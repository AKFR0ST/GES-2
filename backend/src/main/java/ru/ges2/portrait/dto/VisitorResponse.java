package ru.ges2.portrait.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import ru.ges2.portrait.domain.VisitorFamiliarity;
import ru.ges2.portrait.domain.VisitorIdentityStatus;

public record VisitorResponse(
    boolean activated,
    UUID id,
    Instant createdAt,
    String email,
    Map<String, Boolean> consents,
    VisitorIdentityStatus status,
    VisitorFamiliarity familiarity,
    Instant profileLinkedAt) {

  public static VisitorResponse guest() {
    return new VisitorResponse(
        false, null, null, null, Map.of(), VisitorIdentityStatus.GUEST, null, null);
  }
}
