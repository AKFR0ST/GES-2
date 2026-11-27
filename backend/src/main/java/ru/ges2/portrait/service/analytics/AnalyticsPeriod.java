package ru.ges2.portrait.service.analytics;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import org.springframework.http.HttpStatus;
import ru.ges2.portrait.exception.ApiException;

/** Inclusive Moscow calendar dates → UTC instant half-open bounds [start, end). */
public record AnalyticsPeriod(LocalDate from, LocalDate to, Instant startInclusive, Instant endExclusive) {

  public static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  public static AnalyticsPeriod resolve(String fromParam, String toParam, Clock clock) {
    LocalDate today = LocalDate.now(clock.withZone(MOSCOW));
    LocalDate to = parseOrDefault(toParam, today);
    LocalDate from = parseOrDefault(fromParam, to.minusDays(6));
    if (from.isAfter(to)) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "invalid_period", "from must be on or before to (Europe/Moscow)");
    }
    // Cap to a reasonable hackathon window; still SQL-backed.
    if (from.until(to).getDays() > 366) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "invalid_period", "Period must be at most 366 days");
    }
    Instant start = from.atStartOfDay(MOSCOW).toInstant();
    Instant end = to.plusDays(1).atStartOfDay(MOSCOW).toInstant();
    return new AnalyticsPeriod(from, to, start, end);
  }

  private static LocalDate parseOrDefault(String value, LocalDate fallback) {
    if (value == null || value.isBlank()) {
      return fallback;
    }
    try {
      return LocalDate.parse(value.trim());
    } catch (DateTimeParseException ex) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "invalid_date", "Expected YYYY-MM-DD in Europe/Moscow calendar");
    }
  }

  public boolean containsVisitDate(LocalDate visitDate) {
    return visitDate != null && !visitDate.isBefore(from) && !visitDate.isAfter(to);
  }
}
