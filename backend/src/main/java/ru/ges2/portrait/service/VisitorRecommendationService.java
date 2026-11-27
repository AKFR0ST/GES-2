package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.VisitGoal;
import ru.ges2.portrait.dto.VisitorRecommendationsResponse;
import ru.ges2.portrait.dto.VisitorRecommendationsResponse.VisitorRecommendationItem;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;

/**
 * Personalized visitor recommendations from cookie session only. Never trusts a client visitorId.
 * Sparse / no-consent / guest → honest non-personalized current lineup.
 */
@Service
public class VisitorRecommendationService {

  private static final int TOP_N = 3;

  private final VisitorService visitorService;
  private final CulturalEventRepository eventRepository;
  private final ActivityRepository activityRepository;
  private final Clock clock;

  public VisitorRecommendationService(
      VisitorService visitorService,
      CulturalEventRepository eventRepository,
      ActivityRepository activityRepository,
      Clock clock) {
    this.visitorService = visitorService;
    this.eventRepository = eventRepository;
    this.activityRepository = activityRepository;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public VisitorRecommendationsResponse recommend(Optional<UUID> cookieVisitorId) {
    Instant now = clock.instant();
    List<CulturalEvent> current = eventRepository.findCurrentAndUpcoming(now);

    if (cookieVisitorId.isEmpty()) {
      return generalLineup(now, current, "Гость — общая афиша без персонального профиля.");
    }

    VisitorResponseGuard guard = resolveVisitor(cookieVisitorId.get());
    if (guard == null) {
      return generalLineup(now, current, "Гость — общая афиша без персонального профиля.");
    }
    if (!guard.personalizationGranted()) {
      return generalLineup(
          now, current, "Персонализация отключена — показана общая текущая афиша.");
    }

    List<Activity> activities =
        activityRepository.findByVisitorIdOrderByOccurredAtAsc(guard.visitorId());
    if (activities.isEmpty()) {
      return generalLineup(
          now, current, "Пока мало сигналов — общая афиша; персональные подборки появятся позже.");
    }

    Map<String, Double> directScores = new HashMap<>();
    Map<String, Double> tagWeights = new LinkedHashMap<>();
    Set<String> attended = new HashSet<>();
    Set<String> routeHints = new HashSet<>();
    int signalCount = 0;

    Set<String> favorites = VisitorStatsService.currentFavorites(activities);

    for (Activity activity : activities) {
      int weight = ActionWeights.of(activity.getType());
      if (weight <= 0 && activity.getType() != ActivityType.EVENT_FAVORITED) {
        continue;
      }
      signalCount++;
      switch (activity.getType()) {
        case EVENT_ATTENDED -> {
          if (activity.getTargetId() != null) {
            attended.add(activity.getTargetId());
            directScores.merge(activity.getTargetId(), (double) weight, Double::sum);
          }
        }
        case EVENT_VIEWED, EVENT_REGISTERED, EVENT_PURCHASE_INTENT -> {
          if (activity.getTargetId() != null) {
            directScores.merge(activity.getTargetId(), (double) weight, Double::sum);
          }
        }
        case EVENT_FAVORITED, EVENT_UNFAVORITED -> {
          // handled via current favorites set
        }
        case PURPOSE_SELECTED -> {
          Object purpose = activity.getProperties().get("purpose");
          if (purpose != null) {
            VisitGoal goal = VisitGoal.fromPurpose(purpose.toString());
            tagWeights.merge(goal.name().toLowerCase(Locale.ROOT), (double) weight, Double::sum);
            for (String tag : tagsForGoal(goal)) {
              tagWeights.merge(tag, (double) weight * 0.5, Double::sum);
            }
          }
        }
        case ROUTE_SELECTED -> {
          Object route = activity.getProperties().get("routeId");
          if (route != null) {
            routeHints.add(route.toString().toLowerCase(Locale.ROOT));
          }
          tagWeights.merge("route", (double) weight, Double::sum);
        }
        default -> {
          // artwork / share contribute soft category-agnostic interest
          tagWeights.merge("interest", weight * 0.25, Double::sum);
        }
      }
    }

    for (String favoriteId : favorites) {
      signalCount++;
      directScores.merge(favoriteId, (double) ActionWeights.of(ActivityType.EVENT_FAVORITED), Double::sum);
    }

    if (signalCount == 0) {
      return generalLineup(
          now, current, "Пока мало сигналов — общая афиша; персональные подборки появятся позже.");
    }

    List<Scored> scored = new ArrayList<>();
    for (CulturalEvent event : current) {
      double score = directScores.getOrDefault(event.getId(), 0.0);
      List<String> reasons = new ArrayList<>();
      if (score > 0) {
        reasons.add("вы уже проявляли интерес к этому событию");
      }
      for (String tag : event.getTags()) {
        Double w = tagWeights.get(tag.toLowerCase(Locale.ROOT));
        if (w != null && w > 0) {
          score += w;
          reasons.add("совпадает с вашими интересами («" + tag + "»)");
        }
      }
      String categoryHint = event.getCategory().name().toLowerCase(Locale.ROOT);
      Double catW = tagWeights.get(categoryHint);
      if (catW != null) {
        score += catW * 0.25;
        reasons.add("близко к выбранным сценариям визита");
      }
      if (event.getTags().stream().anyMatch(t -> routeHints.contains(t.toLowerCase(Locale.ROOT)))) {
        score += 1.0;
        reasons.add("перекликается с выбранным маршрутом");
      }
      if (attended.contains(event.getId())) {
        // Prefer alternatives when other options exist.
        score *= 0.15;
        reasons.add("вы уже были на этом событии");
      }
      if (score <= 0) {
        continue;
      }
      String reasonRu =
          reasons.isEmpty()
              ? "Подборка по вашим действиям в приложении."
              : "Потому что " + String.join("; ", reasons) + ".";
      scored.add(new Scored(event, score, reasonRu, attended.contains(event.getId())));
    }

    scored.sort(
        Comparator.comparingDouble(Scored::score)
            .reversed()
            .thenComparing(s -> s.event().getId()));

    // Prefer non-attended when alternatives exist.
    List<Scored> preferred =
        scored.stream().filter(s -> !s.attended()).toList();
    List<Scored> pool = preferred.size() >= TOP_N ? preferred : scored;

    if (pool.isEmpty()) {
      return generalLineup(
          now, current, "Персональных совпадений мало — показана общая текущая афиша.");
    }

    int limit = Math.min(TOP_N, pool.size());
    List<VisitorRecommendationItem> items = new ArrayList<>();
    for (int i = 0; i < limit; i++) {
      Scored s = pool.get(i);
      items.add(
          new VisitorRecommendationItem(
              s.event().getId(),
              s.event().getTitle(),
              s.event().getStartsAt().toString(),
              List.copyOf(s.event().getTags()),
              s.reasonRu()));
    }

    return new VisitorRecommendationsResponse(
        now.toString(),
        true,
        "PERSONAL",
        "Персональные рекомендации по вашим действиям. Не претендуют на знание всей аудитории ГЭС-2.",
        items);
  }

  private VisitorResponseGuard resolveVisitor(UUID id) {
    try {
      Visitor visitor = visitorService.requireVisitor(Optional.of(id));
      boolean granted = visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION);
      return new VisitorResponseGuard(visitor.getId(), granted);
    } catch (RuntimeException ex) {
      return null;
    }
  }

  private VisitorRecommendationsResponse generalLineup(
      Instant now, List<CulturalEvent> current, String note) {
    List<VisitorRecommendationItem> items = new ArrayList<>();
    int limit = Math.min(TOP_N, current.size());
    for (int i = 0; i < limit; i++) {
      CulturalEvent event = current.get(i);
      items.add(
          new VisitorRecommendationItem(
              event.getId(),
              event.getTitle(),
              event.getStartsAt().toString(),
              List.copyOf(event.getTags()),
              "Сейчас в афише ГЭС-2 (общая подборка, без персонализации)."));
    }
    return new VisitorRecommendationsResponse(
        now.toString(), false, "GENERAL", note, items);
  }

  private static List<String> tagsForGoal(VisitGoal goal) {
    return switch (goal) {
      case ART -> List.of("exhibition", "installation", "light", "paper", "sculpture");
      case LEISURE -> List.of("evening", "family", "live");
      case WORK -> List.of("workshop", "tour", "mediator");
      case SOCIAL -> List.of("group", "live");
      case EVENT -> List.of("live", "performance", "sound");
      case OTHER, UNKNOWN -> List.of("route");
    };
  }

  private record VisitorResponseGuard(UUID visitorId, boolean personalizationGranted) {}

  private record Scored(CulturalEvent event, double score, String reasonRu, boolean attended) {}
}
