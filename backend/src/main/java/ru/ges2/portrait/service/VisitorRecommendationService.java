package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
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
 * Interest transfers across similar events (category + tags + action weights), not same object only.
 * Sparse / no-consent / guest → honest non-personalized current lineup; empty catalog is explicit.
 */
@Service
public class VisitorRecommendationService {

  private static final int TOP_N = 3;
  private static final String EMPTY_CATALOG_NOTE =
      "Сейчас нет событий в афише. Загляните позже или откройте каталог, когда появятся даты.";
  private static final String PAD_REASON =
      "Сейчас в афише ГЭС-2 (дополнение общей подборкой — персональных совпадений меньше трёх).";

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

    if (current.isEmpty()) {
      return emptyCatalog(now);
    }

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
    Map<String, Double> categoryWeights = new LinkedHashMap<>();
    Set<String> attended = new HashSet<>();
    Set<String> routeHints = new HashSet<>();
    int signalCount = 0;

    Set<String> favorites = VisitorStatsService.currentFavorites(activities);
    Map<String, CulturalEvent> knownEvents = indexKnownEvents(activities, favorites, current);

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
            transferEventInterest(
                activity.getTargetId(), weight, knownEvents, tagWeights, categoryWeights);
          }
        }
        case EVENT_VIEWED, EVENT_REGISTERED, EVENT_PURCHASE_INTENT -> {
          if (activity.getTargetId() != null) {
            directScores.merge(activity.getTargetId(), (double) weight, Double::sum);
            transferEventInterest(
                activity.getTargetId(), weight, knownEvents, tagWeights, categoryWeights);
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
            categoryWeights.merge(
                goal.name().toLowerCase(Locale.ROOT), (double) weight * 0.35, Double::sum);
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
      double favWeight = ActionWeights.of(ActivityType.EVENT_FAVORITED);
      directScores.merge(favoriteId, favWeight, Double::sum);
      transferEventInterest(favoriteId, favWeight, knownEvents, tagWeights, categoryWeights);
    }

    if (signalCount == 0) {
      return generalLineup(
          now, current, "Пока мало сигналов — общая афиша; персональные подборки появятся позже.");
    }

    List<Scored> scored = new ArrayList<>();
    for (CulturalEvent event : current) {
      double score = directScores.getOrDefault(event.getId(), 0.0);
      List<String> reasons = new ArrayList<>();
      boolean direct = score > 0;
      if (direct) {
        reasons.add("вы уже проявляли интерес к этому событию");
      }
      for (String tag : event.getTags()) {
        Double w = tagWeights.get(tag.toLowerCase(Locale.ROOT));
        if (w != null && w > 0) {
          // Similar-event transfer (tags), not same object only.
          score += w;
          reasons.add("совпадает с вашими интересами («" + tag + "»)");
        }
      }
      String categoryHint = event.getCategory().name().toLowerCase(Locale.ROOT);
      Double catW = categoryWeights.get(categoryHint);
      if (catW != null && catW > 0) {
        score += catW * 0.55;
        if (!direct) {
          reasons.add("близко к событиям той же категории, которыми вы интересовались");
        } else {
          reasons.add("близко к выбранным сценариям визита");
        }
      }
      Double purposeCat = tagWeights.get(categoryHint);
      if (purposeCat != null && purposeCat > 0 && catW == null) {
        score += purposeCat * 0.25;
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
    List<Scored> preferred = scored.stream().filter(s -> !s.attended()).toList();
    List<Scored> pool = preferred.size() >= 1 ? preferred : scored;

    if (pool.isEmpty()) {
      return generalLineup(
          now, current, "Персональных совпадений мало — показана общая текущая афиша.");
    }

    List<VisitorRecommendationItem> items = new ArrayList<>();
    Set<String> usedIds = new LinkedHashSet<>();
    int personalLimit = Math.min(TOP_N, pool.size());
    for (int i = 0; i < personalLimit; i++) {
      Scored s = pool.get(i);
      usedIds.add(s.event().getId());
      items.add(
          new VisitorRecommendationItem(
              s.event().getId(),
              s.event().getTitle(),
              s.event().getStartsAt().toString(),
              List.copyOf(s.event().getTags()),
              s.reasonRu()));
    }

    boolean padded = false;
    if (items.size() < TOP_N) {
      for (CulturalEvent event : current) {
        if (items.size() >= TOP_N) {
          break;
        }
        if (usedIds.contains(event.getId())) {
          continue;
        }
        usedIds.add(event.getId());
        items.add(
            new VisitorRecommendationItem(
                event.getId(),
                event.getTitle(),
                event.getStartsAt().toString(),
                List.copyOf(event.getTags()),
                PAD_REASON));
        padded = true;
      }
    }

    String note =
        padded
            ? "Персональные совпадения дополнены общей афишей до трёх позиций. Не претендуют на знание всей аудитории ГЭС-2."
            : "Персональные рекомендации по вашим действиям. Не претендуют на знание всей аудитории ГЭС-2.";

    return new VisitorRecommendationsResponse(now.toString(), true, "PERSONAL", note, items);
  }

  private Map<String, CulturalEvent> indexKnownEvents(
      List<Activity> activities, Set<String> favorites, List<CulturalEvent> current) {
    Map<String, CulturalEvent> known = new HashMap<>();
    for (CulturalEvent event : current) {
      known.put(event.getId(), event);
    }
    Set<String> needed = new HashSet<>(favorites);
    for (Activity activity : activities) {
      if (activity.getTargetId() != null
          && activity.getType().name().startsWith("EVENT_")) {
        needed.add(activity.getTargetId());
      }
    }
    for (String id : needed) {
      if (!known.containsKey(id)) {
        eventRepository.findById(id).ifPresent(event -> known.put(id, event));
      }
    }
    return known;
  }

  private static void transferEventInterest(
      String eventId,
      double weight,
      Map<String, CulturalEvent> knownEvents,
      Map<String, Double> tagWeights,
      Map<String, Double> categoryWeights) {
    CulturalEvent event = knownEvents.get(eventId);
    if (event == null || weight <= 0) {
      return;
    }
    categoryWeights.merge(
        event.getCategory().name().toLowerCase(Locale.ROOT), weight, Double::sum);
    for (String tag : event.getTags()) {
      tagWeights.merge(tag.toLowerCase(Locale.ROOT), weight * 0.75, Double::sum);
    }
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

  private VisitorRecommendationsResponse emptyCatalog(Instant now) {
    return new VisitorRecommendationsResponse(
        now.toString(), false, "GENERAL", EMPTY_CATALOG_NOTE, List.of());
  }

  private VisitorRecommendationsResponse generalLineup(
      Instant now, List<CulturalEvent> current, String note) {
    if (current.isEmpty()) {
      return emptyCatalog(now);
    }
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
