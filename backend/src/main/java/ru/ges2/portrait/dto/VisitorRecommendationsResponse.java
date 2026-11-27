package ru.ges2.portrait.dto;

import java.util.List;

/** Cookie-scoped visitor recommendations (never trust a client-supplied visitorId). */
public record VisitorRecommendationsResponse(
    String generatedAt,
    boolean personalized,
    String mode,
    String note,
    List<VisitorRecommendationItem> items) {

  public record VisitorRecommendationItem(
      String eventId, String title, String startsAt, List<String> tags, String reasonRu) {}
}
