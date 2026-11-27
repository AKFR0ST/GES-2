package ru.ges2.portrait.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record VisitorResponse(
    boolean activated,
    UUID id,
    Instant createdAt,
    String email,
    Map<String, Boolean> consents) {

  public static VisitorResponse guest() {
    return new VisitorResponse(false, null, null, null, Map.of());
  }
}
