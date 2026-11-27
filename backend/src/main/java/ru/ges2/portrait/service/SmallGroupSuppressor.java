package ru.ges2.portrait.service;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Merges or hides count buckets below a k-anonymity-style threshold so suppressed values cannot be
 * reconstructed from sibling fields.
 *
 * <p>Strategy: values &lt; threshold merge into {@code OTHER}. If {@code OTHER} itself stays below
 * the threshold, it is dropped. Callers must align published totals (e.g. {@code interactions})
 * with the sum of the returned action map so the missing mass is not inferable.
 */
public final class SmallGroupSuppressor {

  public static final String OTHER_KEY = "OTHER";

  private SmallGroupSuppressor() {}

  public static Map<String, Integer> suppress(Map<String, Integer> raw, int threshold) {
    Map<String, Integer> published = new LinkedHashMap<>();
    int other = 0;
    if (raw != null) {
      for (Map.Entry<String, Integer> entry : raw.entrySet()) {
        String key = entry.getKey();
        int value = entry.getValue() == null ? 0 : entry.getValue();
        if (value <= 0) {
          continue;
        }
        if (OTHER_KEY.equals(key) || value < threshold) {
          other += value;
        } else {
          published.put(key, value);
        }
      }
    }
    if (other >= threshold) {
      published.put(OTHER_KEY, other);
    }
    return published;
  }

  public static int sum(Map<String, Integer> counts) {
    if (counts == null || counts.isEmpty()) {
      return 0;
    }
    int total = 0;
    for (Integer value : counts.values()) {
      if (value != null) {
        total += value;
      }
    }
    return total;
  }
}
