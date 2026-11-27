package ru.ges2.portrait.service;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.EventCategory;
import ru.ges2.portrait.dto.VisitorStatsResponse;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.repository.VisitRepository;

@Service
public class VisitorStatsService {

  private final VisitorService visitorService;
  private final ActivityRepository activityRepository;
  private final CulturalEventRepository eventRepository;
  private final VisitRepository visitRepository;

  public VisitorStatsService(
      VisitorService visitorService,
      ActivityRepository activityRepository,
      CulturalEventRepository eventRepository,
      VisitRepository visitRepository) {
    this.visitorService = visitorService;
    this.activityRepository = activityRepository;
    this.eventRepository = eventRepository;
    this.visitRepository = visitRepository;
  }

  @Transactional(readOnly = true)
  public VisitorStatsResponse stats(Optional<UUID> cookieVisitorId) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    long seed = visitor.getId().getMostSignificantBits() ^ visitor.getId().getLeastSignificantBits();

    if (!visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION)) {
      return emptyStats(seed);
    }

    List<Activity> activities =
        activityRepository.findByVisitorIdOrderByOccurredAtAsc(visitor.getId());
    Set<String> favorites = currentFavorites(activities);
    Map<String, Integer> countsByAction = new LinkedHashMap<>();
    Map<String, Integer> countsByCategory = new LinkedHashMap<>();

    for (ActivityType type : ActivityType.values()) {
      if (type.isClientAllowed() || type == ActivityType.EVENT_ATTENDED) {
        countsByAction.put(type.name(), 0);
      }
    }
    for (EventCategory category : EventCategory.values()) {
      countsByCategory.put(category.name(), 0);
    }

    int interactions = 0;
    for (Activity activity : activities) {
      // Favorites: count interest from current favorite set once, not every FAVORITED row.
      if (activity.getType() == ActivityType.EVENT_FAVORITED
          || activity.getType() == ActivityType.EVENT_UNFAVORITED) {
        continue;
      }
      interactions++;
      countsByAction.merge(activity.getType().name(), 1, Integer::sum);
      bumpCategory(countsByCategory, activity);
    }

    for (String favoriteId : favorites) {
      interactions++;
      countsByAction.merge(ActivityType.EVENT_FAVORITED.name(), 1, Integer::sum);
      eventRepository
          .findById(favoriteId)
          .map(CulturalEvent::getCategory)
          .ifPresent(category -> countsByCategory.merge(category.name(), 1, Integer::sum));
    }

    // Observed visits (one per Moscow day) — separate from counter entrances / tickets.
    int visits = (int) visitRepository.countByVisitorId(visitor.getId());

    return new VisitorStatsResponse(
        seed,
        interactions,
        countsByCategory,
        countsByAction,
        List.copyOf(favorites),
        visits,
        ActionWeights.all());
  }

  private VisitorStatsResponse emptyStats(long seed) {
    Map<String, Integer> countsByAction = new LinkedHashMap<>();
    Map<String, Integer> countsByCategory = new LinkedHashMap<>();
    for (ActivityType type : ActivityType.values()) {
      if (type.isClientAllowed() || type == ActivityType.EVENT_ATTENDED) {
        countsByAction.put(type.name(), 0);
      }
    }
    for (EventCategory category : EventCategory.values()) {
      countsByCategory.put(category.name(), 0);
    }
    return new VisitorStatsResponse(
        seed, 0, countsByCategory, countsByAction, List.of(), 0, ActionWeights.all());
  }

  /**
   * Derive current favorites from the latest FAVORITED / UNFAVORITED state per target. Repeat
   * favorites do not accumulate beyond membership in this set.
   */
  static Set<String> currentFavorites(List<Activity> activities) {
    Set<String> favorites = new LinkedHashSet<>();
    for (Activity activity : activities) {
      if (activity.getTargetId() == null) {
        continue;
      }
      if (activity.getType() == ActivityType.EVENT_FAVORITED) {
        favorites.add(activity.getTargetId());
      } else if (activity.getType() == ActivityType.EVENT_UNFAVORITED) {
        favorites.remove(activity.getTargetId());
      }
    }
    return favorites;
  }

  private void bumpCategory(Map<String, Integer> countsByCategory, Activity activity) {
    if (activity.getTargetId() == null) {
      return;
    }
    switch (activity.getType()) {
      case EVENT_VIEWED, EVENT_REGISTERED, EVENT_PURCHASE_INTENT, EVENT_ATTENDED ->
          eventRepository
              .findById(activity.getTargetId())
              .map(CulturalEvent::getCategory)
              .ifPresent(
                  category -> {
                    int bump = activity.getType() == ActivityType.EVENT_ATTENDED ? 2 : 1;
                    countsByCategory.merge(category.name(), bump, Integer::sum);
                  });
      default -> {
        // artwork / purpose / route do not map to event categories
      }
    }
  }
}
