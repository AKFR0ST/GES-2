package ru.ges2.portrait.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import ru.ges2.portrait.domain.VisitEvidence;

/** Cookie-bound personal history for a LINKED (or TEMPORARY) profile. */
public record VisitorHistoryResponse(
    List<VisitHistoryItem> visits, List<AttendedEventItem> attendedEvents) {

  public record VisitHistoryItem(
      LocalDate visitDate,
      Instant startedAt,
      String purpose,
      VisitEvidence evidence,
      boolean demoSimulated) {}

  public record AttendedEventItem(
      String eventId, String title, Instant attendedAt) {}
}
