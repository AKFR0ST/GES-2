package ru.ges2.portrait.service.analytics;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.VisitGoal;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.SegmentMetric;
import ru.ges2.portrait.entity.Consent;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ConsentRepository;
import ru.ges2.portrait.repository.VisitorRepository;

/**
 * JTBD-style segments from visit-linked goals. Size = unique observed profiles in the segment for
 * the period. Overlap across segments is possible when a profile has different purposes on
 * different days. Does not mix game archetypes with JTBD.
 */
@Service
public class SegmentAnalyticsService {

  private final ConsentRepository consentRepository;
  private final VisitorRepository visitorRepository;

  public SegmentAnalyticsService(
      ConsentRepository consentRepository, VisitorRepository visitorRepository) {
    this.consentRepository = consentRepository;
    this.visitorRepository = visitorRepository;
  }

  @Transactional(readOnly = true)
  public List<SegmentMetric> build(AnalyticsPeriod period, List<Visit> visits) {
    Map<VisitGoal, Set<UUID>> byGoal = new EnumMap<>(VisitGoal.class);
    for (VisitGoal goal : VisitGoal.values()) {
      byGoal.put(goal, new LinkedHashSet<>());
    }
    for (Visit visit : visits) {
      VisitGoal goal = VisitGoal.fromPurpose(visit.getPurpose());
      byGoal.get(goal).add(visit.getVisitorId());
    }

    Set<UUID> allProfiles =
        visits.stream().map(Visit::getVisitorId).collect(Collectors.toCollection(LinkedHashSet::new));
    Set<UUID> crmReachable = crmReachableIds(allProfiles);

    List<SegmentMetric> result = new ArrayList<>();
    for (VisitGoal goal : VisitGoal.values()) {
      Set<UUID> members = byGoal.get(goal);
      long reachable = members.stream().filter(crmReachable::contains).count();
      SegmentTemplate template = templateFor(goal);
      result.add(
          new SegmentMetric(
              goal.name(),
              members.size(),
              reachable,
              template.hypothesis(),
              template.eventTags(),
              template.proposals(),
              "Size = unique observed profiles with this visit-linked goal in period. "
                  + "A profile may appear in multiple segments across days (overlap possible). "
                  + "CRM-reachable counted separately (email + active MARKETING). "
                  + "JTBD segments — not game archetypes."));
    }
    return result;
  }

  private Set<UUID> crmReachableIds(Set<UUID> candidates) {
    if (candidates.isEmpty()) {
      return Set.of();
    }
    List<Visitor> withEmail = visitorRepository.findWithEmailByIdIn(candidates);
    Set<UUID> withEmailIds =
        withEmail.stream().map(Visitor::getId).collect(Collectors.toCollection(LinkedHashSet::new));
    if (withEmailIds.isEmpty()) {
      return Set.of();
    }
    List<Consent> marketing =
        consentRepository.findGrantedForVisitors(ConsentType.MARKETING, withEmailIds);
    return marketing.stream()
        .map(Consent::getVisitorId)
        .collect(Collectors.toCollection(LinkedHashSet::new));
  }

  private static SegmentTemplate templateFor(VisitGoal goal) {
    return switch (goal) {
      case ART ->
          new SegmentTemplate(
              "Интерес к искусству и выставкам (гипотеза по visit-linked ART).",
              List.of("exhibition", "installation", "light"),
              List.of("Подсветить текущие выставки", "Медиаторский тур по экспозиции"));
      case LEISURE ->
          new SegmentTemplate(
              "Досуговый визит без жёсткой программы (гипотеза; словарь DEMO).",
              List.of("evening", "live", "family"),
              List.of("Мягкие вечерние события", "Семейные форматы без давления"));
      case WORK ->
          new SegmentTemplate(
              "Рабочий/профессиональный контекст визита (гипотеза).",
              List.of("workshop", "tour"),
              List.of("Воркшопы и профессиональные встречи", "Слоты вне пикового досуга"));
      case SOCIAL ->
          new SegmentTemplate(
              "Социальный визит — встреча и общение (гипотеза).",
              List.of("group", "live"),
              List.of("Групповые форматы", "События с пространством для общения"));
      case EVENT ->
          new SegmentTemplate(
              "Пришли ради конкретного события (гипотеза).",
              List.of("live", "performance"),
              List.of("Напоминание о ближайших перформансах", "Связанные события той же серии"));
      case OTHER ->
          new SegmentTemplate(
              "Прочая заявленная цель (гипотеза; не смешивать с архетипами игр).",
              List.of("route"),
              List.of("Уточнить цель при следующем чек-ине", "Общий обзор афиши"));
      case UNKNOWN ->
          new SegmentTemplate(
              "Цель не указана — UNKNOWN остаётся отдельным сегментом.",
              List.of(),
              List.of("Мягко предложить выбрать сценарий визита", "Не приписывать JTBD без данных"));
    };
  }

  private record SegmentTemplate(
      String hypothesis, List<String> eventTags, List<String> proposals) {}
}
