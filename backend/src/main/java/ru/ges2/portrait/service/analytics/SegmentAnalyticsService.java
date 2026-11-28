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
 * different days. Does not invent demographics or physical segment size from a tiny digital sample.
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
    long multiSegmentProfiles = countMultiSegmentProfiles(byGoal);

    List<SegmentMetric> result = new ArrayList<>();
    for (VisitGoal goal : VisitGoal.values()) {
      Set<UUID> members = byGoal.get(goal);
      long reachable = members.stream().filter(crmReachable::contains).count();
      SegmentTemplate template = templateFor(goal);
      String sizeNote =
          members.isEmpty()
              ? "Observed audience size 0 for this goal in period — no physical extrapolation."
              : "Observed digital audience size = unique profiles with this visit-linked goal ("
                  + members.size()
                  + "). Not a physical segment census; no demographics invented.";
      result.add(
          new SegmentMetric(
              goal.name(),
              template.displayName(),
              members.size(),
              reachable,
              template.hypothesis(),
              template.eventTags(),
              template.proposals(),
              sizeNote
                  + " CRM-reachable counted separately (email + active MARKETING). JTBD — not game archetypes.",
              members.isEmpty() ? List.of() : template.eventTags(),
              template.marketingAction(),
              template.recommendedEvents(),
              "Segment overlap is transparent: a profile may appear in multiple goals across days"
                  + (multiSegmentProfiles > 0
                      ? " (profiles in ≥2 goals this period: " + multiSegmentProfiles + ")."
                      : ".")));
    }
    return result;
  }

  private static long countMultiSegmentProfiles(Map<VisitGoal, Set<UUID>> byGoal) {
    Map<UUID, Integer> counts = new java.util.HashMap<>();
    for (Set<UUID> members : byGoal.values()) {
      for (UUID id : members) {
        counts.merge(id, 1, Integer::sum);
      }
    }
    return counts.values().stream().filter(c -> c >= 2).count();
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
              "Искусство / выставки",
              "Интерес к искусству и выставкам (гипотеза по visit-linked ART).",
              List.of("exhibition", "installation", "light"),
              List.of("Подсветить текущие выставки", "Медиаторский тур по экспозиции"),
              "Предложить медиаторский тур и карту экспозиции посетителям с ART.",
              List.of("Текущие выставки", "Медиаторский тур"));
      case LEISURE ->
          new SegmentTemplate(
              "Досуг",
              "Досуговый визит без жёсткой программы (гипотеза; словарь DEMO). Не экстраполировать на весь физ. поток.",
              List.of("evening", "live", "family"),
              List.of("Мягкие вечерние события", "Семейные форматы без давления"),
              "Тест мягких вечерних форматов на досуговом сегменте (цифровая выборка).",
              List.of("Вечерние события", "Семейные форматы"));
      case WORK ->
          new SegmentTemplate(
              "Работа / профессия",
              "Рабочий/профессиональный контекст визита (гипотеза).",
              List.of("workshop", "tour"),
              List.of("Воркшопы и профессиональные встречи", "Слоты вне пикового досуга"),
              "Предложить воркшопы в будни вне пикового досуга.",
              List.of("Воркшопы", "Профессиональные встречи"));
      case SOCIAL ->
          new SegmentTemplate(
              "Социальный визит",
              "Социальный визит — встреча и общение (гипотеза).",
              List.of("group", "live"),
              List.of("Групповые форматы", "События с пространством для общения"),
              "Продвигать групповые форматы с зоной для общения.",
              List.of("Групповые форматы", "Live с пространством для общения"));
      case EVENT ->
          new SegmentTemplate(
              "Конкретное событие",
              "Пришли ради конкретного события (гипотеза).",
              List.of("live", "performance"),
              List.of("Напоминание о ближайших перформансах", "Связанные события той же серии"),
              "Напомнить о связанных событиях той же серии.",
              List.of("Ближайшие перформансы", "Серия событий"));
      case OTHER ->
          new SegmentTemplate(
              "Прочее",
              "Прочая заявленная цель (гипотеза; не смешивать с архетипами игр).",
              List.of("route"),
              List.of("Уточнить цель при следующем чек-ине", "Общий обзор афиши"),
              "Мягко уточнить цель при следующем чек-ине.",
              List.of("Обзор афиши"));
      case UNKNOWN ->
          new SegmentTemplate(
              "Цель не указана",
              "Цель не указана — UNKNOWN остаётся отдельным сегментом.",
              List.of(),
              List.of("Мягко предложить выбрать сценарий визита", "Не приписывать JTBD без данных"),
              "Предложить выбрать сценарий визита без давления; не приписывать JTBD.",
              List.of());
    };
  }

  private record SegmentTemplate(
      String displayName,
      String hypothesis,
      List<String> eventTags,
      List<String> proposals,
      String marketingAction,
      List<String> recommendedEvents) {}
}
