package ru.ges2.portrait.service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import ru.ges2.portrait.domain.ActivityType;

/**
 * Shared action weights for portrait, canvas aggregates, and recommendations.
 *
 * <p>Hierarchy (Stage 9): VIEW 1 &lt; FAVORITE 2 &lt; REGISTER/PURCHASE 3 &lt; ATTENDED 5. Favorites
 * use current state in personal stats (see {@link VisitorStatsService}), so toggle loops do not
 * inflate forever.
 */
public final class ActionWeights {

  private static final Map<String, Integer> WEIGHTS;

  static {
    Map<String, Integer> map = new LinkedHashMap<>();
    map.put(ActivityType.EVENT_VIEWED.name(), 1);
    map.put(ActivityType.ARTWORK_VIEWED.name(), 1);
    map.put(ActivityType.EVENT_FAVORITED.name(), 2);
    map.put(ActivityType.PURPOSE_SELECTED.name(), 2);
    map.put(ActivityType.ROUTE_SELECTED.name(), 2);
    map.put(ActivityType.PORTRAIT_SHARED.name(), 2);
    map.put(ActivityType.EVENT_REGISTERED.name(), 3);
    map.put(ActivityType.EVENT_PURCHASE_INTENT.name(), 3);
    map.put(ActivityType.ARTWORK_SCANNED.name(), 3);
    map.put(ActivityType.EVENT_ATTENDED.name(), 5);
    map.put(ActivityType.EVENT_UNFAVORITED.name(), 0);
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
