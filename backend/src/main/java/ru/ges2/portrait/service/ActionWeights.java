package ru.ges2.portrait.service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import ru.ges2.portrait.domain.ActivityType;

/**
 * Simple replaceable action weights for portrait interest. Favorites use current state only (see
 * {@link VisitorStatsService}), so repeating favorite/unfavorite does not inflate forever.
 */
public final class ActionWeights {

  private static final Map<String, Integer> WEIGHTS;

  static {
    Map<String, Integer> map = new LinkedHashMap<>();
    map.put(ActivityType.PURPOSE_SELECTED.name(), 2);
    map.put(ActivityType.ROUTE_SELECTED.name(), 2);
    map.put(ActivityType.EVENT_VIEWED.name(), 1);
    map.put(ActivityType.EVENT_FAVORITED.name(), 3);
    map.put(ActivityType.EVENT_UNFAVORITED.name(), 0);
    map.put(ActivityType.EVENT_REGISTERED.name(), 5);
    map.put(ActivityType.EVENT_PURCHASE_INTENT.name(), 5);
    map.put(ActivityType.ARTWORK_VIEWED.name(), 1);
    map.put(ActivityType.ARTWORK_SCANNED.name(), 4);
    map.put(ActivityType.PORTRAIT_SHARED.name(), 2);
    WEIGHTS = Collections.unmodifiableMap(map);
  }

  private ActionWeights() {}

  public static Map<String, Integer> all() {
    return WEIGHTS;
  }

  public static int of(ActivityType type) {
    return WEIGHTS.getOrDefault(type.name(), 0);
  }
}
