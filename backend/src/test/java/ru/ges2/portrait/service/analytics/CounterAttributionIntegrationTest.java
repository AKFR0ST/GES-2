package ru.ges2.portrait.service.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.entity.SensorReading;
import ru.ges2.portrait.repository.SensorReadingRepository;

/**
 * BUG-13: whole interval attributed to Moscow start day — never fully counted in two adjacent
 * periods; dashboard totals align with day-series / canvas rule.
 */
@SpringBootTest
@ActiveProfiles("test")
class CounterAttributionIntegrationTest {

  private static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  @Autowired private AnalyticsMetricsService analyticsMetricsService;
  @Autowired private SensorReadingRepository sensorReadingRepository;
  @Autowired private Clock clock;

  @BeforeEach
  void clean() {
    sensorReadingRepository.deleteAll();
  }

  @Test
  void multiDayIntervalAttributedOnlyToStartDayPeriod() {
    LocalDate dayA = LocalDate.now(clock.withZone(MOSCOW)).minusDays(2);
    LocalDate dayB = dayA.plusDays(1);
    Instant start = dayA.atStartOfDay(MOSCOW).toInstant();
    Instant end = dayB.plusDays(1).atStartOfDay(MOSCOW).toInstant(); // spans dayA..dayB

    SensorReading reading =
        new SensorReading(UUID.randomUUID(), "bug13-test", "SPAN-1", start, end, 100, 90);
    sensorReadingRepository.save(reading);

    AnalyticsMetricsResponse periodA =
        analyticsMetricsService.build(dayA.toString(), dayA.toString(), false);
    AnalyticsMetricsResponse periodB =
        analyticsMetricsService.build(dayB.toString(), dayB.toString(), false);
    AnalyticsMetricsResponse both =
        analyticsMetricsService.build(dayA.toString(), dayB.toString(), false);

    assertThat(periodA.counter().rawEntrances()).isEqualTo(100L);
    assertThat(periodB.counter().rawEntrances()).isNull();
    assertThat(periodB.counter().intervalsAttributedOutsidePeriod()).isEqualTo(1);
    assertThat(both.counter().rawEntrances()).isEqualTo(100L);

    // Day series: start day only
    assertThat(both.dailySeries()).hasSize(2);
    assertThat(both.dailySeries().get(0).rawEntrances()).isEqualTo(100L);
    assertThat(both.dailySeries().get(1).rawEntrances()).isNull();

    assertThat(both.quality().attributionRule()).contains("BUG-13");
  }

  @Test
  void missingSensorDayIsNullNotZero() {
    LocalDate day = LocalDate.now(clock.withZone(MOSCOW));
    AnalyticsMetricsResponse empty =
        analyticsMetricsService.build(day.toString(), day.toString(), false);
    assertThat(empty.counter().rawEntrances()).isNull();
    assertThat(empty.dailySeries()).hasSize(1);
    assertThat(empty.dailySeries().get(0).rawEntrances()).isNull();
    assertThat(empty.digitalCoverage().periodCoverageQuality()).isEqualTo("NONE");
  }
}
