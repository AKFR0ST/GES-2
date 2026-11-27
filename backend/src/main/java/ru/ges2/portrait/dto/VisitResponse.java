package ru.ges2.portrait.dto;

import java.time.Instant;
import java.util.UUID;
import ru.ges2.portrait.entity.Visit;

public record VisitResponse(
    UUID id,
    String visitDate,
    Instant startedAt,
    Instant endedAt,
    String purpose,
    String evidence,
    boolean created,
    String presence,
    String message,
    /** Present only when both start and end were observed; labeled as a subsample estimate. */
    Long durationSecondsEstimate,
    String durationNote) {

  public static VisitResponse from(
      Visit visit, boolean created, String presence, String message) {
    return from(visit, created, presence, message, null, null);
  }

  public static VisitResponse from(
      Visit visit,
      boolean created,
      String presence,
      String message,
      Long durationSecondsEstimate,
      String durationNote) {
    return new VisitResponse(
        visit.getId(),
        visit.getVisitDate().toString(),
        visit.getStartedAt(),
        visit.getEndedAt(),
        visit.getPurpose(),
        visit.getEvidence().name(),
        created,
        presence,
        message,
        durationSecondsEstimate,
        durationNote);
  }
}
