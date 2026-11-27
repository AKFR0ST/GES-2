package ru.ges2.portrait.service.analytics;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.VisitGoal;
import ru.ges2.portrait.dto.analytics.RecommendationsResponse;
import ru.ges2.portrait.dto.analytics.RecommendationsResponse.RecommendationItem;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.service.ActionWeights;

/**
 * Rank current/upcoming events by tag/goal/route weight sum from recent observed activity. Stable
 * ties by event id. Never invent history — sparse data yields general picks with an honest reason.
 */
@Service
public class RecommendationService {

  private static final int TOP_N = 3;

  private final CulturalEventRepository eventRepository;
  private final ActivityRepository activityRepository;
  private final Clock clock;

  public RecommendationService(
      CulturalEventRepository eventRepository,
      ActivityRepository activityRepository,
      Clock clock) {
    this.eventRepository = eventRepository;
    this.activityRepository = activityRepository;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public RecommendationsResponse recommend() {
    Instant now = clock.instant();
    List<CulturalEvent> current = eventRepository.findCurrentAndUpcoming(now);
    Instant lookbackStart = now.minus(14, ChronoUnit.DAYS);
    List<Activity> recent =
        activityRepository.findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
            lookbackStart, now);

    Map<String, Double> directScores = new HashMap<>();
    Map<String, Double> tagGoalWeights = new LinkedHashMap<>();
    Set<String> routeHints = new HashSet<>();
    int signalCount = 0;

    for (Activity activity : recent) {
      int weight = ActionWeights.of(activity.getType());
      if (weight <= 0) {
        continue;
      }
      signalCount++;
      if (activity.getTargetId() != null
          && (activity.getType() == ActivityType.EVENT_VIEWED
              || activity.getType() == ActivityType.EVENT_FAVORITED
              || activity.getType() == ActivityType.EVENT_REGISTERED
              || activity.getType() == ActivityType.EVENT_PURCHASE_INTENT
              || activity.getType() == ActivityType.EVENT_ATTENDED)) {
        directScores.merge(activity.getTargetId(), (double) weight, Double::sum);
      }
      if (activity.getType() == ActivityType.PURPOSE_SELECTED) {
        Object purpose = activity.getProperties().get("purpose");
        if (purpose != null) {
          VisitGoal goal = VisitGoal.fromPurpose(purpose.toString());
          tagGoalWeights.merge(goal.name().toLowerCase(Locale.ROOT), (double) weight, Double::sum);
          for (String tag : tagsForGoal(goal)) {
            tagGoalWeights.merge(tag, (double) weight * 0.5, Double::sum);
          }
        }
      }
      if (activity.getType() == ActivityType.ROUTE_SELECTED) {
        Object route = activity.getProperties().get("routeId");
        if (route != null) {
          routeHints.add(route.toString().toLowerCase(Locale.ROOT));
        }
        tagGoalWeights.merge("route", (double) weight, Double::sum);
      }
    }

    boolean sparse = signalCount < 3 || current.isEmpty();
    String sparseReason =
        current.isEmpty()
            ? "No current/upcoming events in catalog."
            : (signalCount < 3
                ? "Sparse activity history — general picks by start time; scores not invented."
                : null);

    List<Scored> scored = new ArrayList<>();
    for (CulturalEvent event : current) {
      double score = directScores.getOrDefault(event.getId(), 0.0);
      List<String> matched = new ArrayList<>();
      if (score > 0) {
        matched.add("direct activity weight=" + score);
      }
      for (String tag : event.getTags()) {
        Double w = tagGoalWeights.get(tag.toLowerCase(Locale.ROOT));
        if (w != null && w > 0) {
          score += w;
          matched.add("tag:" + tag + "(+" + w + ")");
        }
      }
      // Category soft match to goals
      String categoryHint = event.getCategory().name().toLowerCase(Locale.ROOT);
      Double catW = tagGoalWeights.get(categoryHint);
      if (catW != null) {
        score += catW * 0.25;
        matched.add("category soft match");
      }
      if (event.getTags().stream().anyMatch(t -> routeHints.contains(t.toLowerCase(Locale.ROOT)))) {
        score += 1.0;
        matched.add("route hint");
      }
      if (sparse && matched.isEmpty()) {
        // General pick: prefer sooner events without inventing affinity history.
        score = 1.0 / (1.0 + ChronoUnit.HOURS.between(now, event.getStartsAt()));
        matched.add("general soonest upcoming (sparse data)");
      }
      String explanation =
          matched.isEmpty()
              ? "Current event with no affinity signals; included only if needed to fill top-N."
              : String.join("; ", matched);
      scored.add(new Scored(event, score, explanation));
    }

    scored.sort(
        Comparator.comparingDouble(Scored::score)
            .reversed()
            .thenComparing(s -> s.event().getId()));

    int limit = Math.min(TOP_N, scored.size());
    List<RecommendationItem> items = new ArrayList<>();
    for (int i = 0; i < limit; i++) {
      Scored s = scored.get(i);
      items.add(
          new RecommendationItem(
              s.event().getId(),
              s.event().getTitle(),
              s.event().getStartsAt().toString(),
              List.copyOf(s.event().getTags()),
              s.score(),
              s.explanation()));
    }

    return new RecommendationsResponse(
        now.toString(), TOP_N, items.size(), sparse, sparseReason, items);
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

  private record Scored(CulturalEvent event, double score, String explanation) {}
}
