package ru.ges2.portrait.dto.analytics;

import java.util.List;

public record RecommendationsResponse(
    String generatedAt,
    int requested,
    int returned,
    boolean sparseData,
    String sparseReason,
    List<RecommendationItem> items) {

  public record RecommendationItem(
      String eventId,
      String title,
      String startsAt,
      List<String> tags,
      double score,
      String explanation) {}
}
