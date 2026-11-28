package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.ActivitySource;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.EventCategory;
import ru.ges2.portrait.dto.CanvasAggregateResponse;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.VisitRepository;

@ExtendWith(MockitoExtension.class)
class CanvasAggregateServiceTest {

  @Mock private ActivityRepository activityRepository;
  @Mock private CulturalEventRepository eventRepository;
  @Mock private SensorReadingRepository sensorReadingRepository;
  @Mock private VisitRepository visitRepository;

  private Ges2Properties properties;
  private CanvasAggregateService service;
  private final Clock clock =
      Clock.fixed(Instant.parse("2026-11-27T12:00:00Z"), ZoneOffset.UTC);

  @BeforeEach
  void setUp() {
    properties = new Ges2Properties();
    properties.getCanvas().setArtificialData(false);
    properties.getCanvas().setSmallGroupThreshold(5);
    properties.getCanvas().setDemoSmallGroupThreshold(1);
    service =
        new CanvasAggregateService(
            activityRepository,
            eventRepository,
            sensorReadingRepository,
            visitRepository,
            properties,
            clock);
  }

  @Test
  void defaultsToMoscowTodayAndReturnsEmptyPublicAggregates() {
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of());
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate(null);

    assertThat(response.date()).isEqualTo("2026-11-27");
    assertThat(response.observedProfiles()).isZero();
    assertThat(response.interactions()).isZero();
    assertThat(response.estimatedTotalVisits()).isNull();
    assertThat(response.observedDigitalVisits()).isZero();
    assertThat(response.dataMode()).isEqualTo("OBSERVED");
    assertThat(response.suppressionThreshold()).isEqualTo(5);
    assertThat(response.revision()).isNotBlank();
    assertThat(response.seed()).isEqualTo(CanvasAggregateService.daySeed(LocalDate.parse("2026-11-27")));
  }

  @Test
  void normalModeSuppressesSmallActionBucketsAndAlignsInteractions() {
    UUID v1 = UUID.randomUUID();
    UUID v2 = UUID.randomUUID();
    Instant t = Instant.parse("2026-11-27T10:00:00Z");
    List<Activity> day =
        List.of(
            activity(v1, ActivityType.PURPOSE_SELECTED, null, t),
            activity(v1, ActivityType.PURPOSE_SELECTED, null, t.plusSeconds(1)),
            activity(v2, ActivityType.ROUTE_SELECTED, null, t.plusSeconds(2)),
            activity(v2, ActivityType.ARTWORK_VIEWED, "demo-art-1", t.plusSeconds(3)),
            activity(v2, ActivityType.ARTWORK_VIEWED, "demo-art-1", t.plusSeconds(4)),
            activity(v2, ActivityType.ARTWORK_VIEWED, "demo-art-1", t.plusSeconds(5)),
            activity(v2, ActivityType.ARTWORK_VIEWED, "demo-art-1", t.plusSeconds(6)),
            activity(v2, ActivityType.ARTWORK_VIEWED, "demo-art-1", t.plusSeconds(7)));

    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(day);
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    // ARTWORK_VIEWED=5 kept; PURPOSE(2)+ROUTE(1)=3 → OTHER dropped (<5)
    assertThat(response.countsByAction()).containsEntry("ARTWORK_VIEWED", 5);
    assertThat(response.countsByAction()).doesNotContainKey("PURPOSE_SELECTED");
    assertThat(response.countsByAction()).doesNotContainKey("ROUTE_SELECTED");
    assertThat(response.countsByAction()).doesNotContainKey(SmallGroupSuppressor.OTHER_KEY);
    assertThat(response.interactions()).isEqualTo(5);
    assertThat(response.observedProfiles()).isEqualTo(2);
    assertThat(response.estimatedTotalVisits()).isNull();
  }

  @Test
  void hidesEntireDayWhenAllActivityIsBelowThreshold() {
    UUID v1 = UUID.randomUUID();
    Instant t = Instant.parse("2026-11-27T10:00:00Z");
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(
            List.of(
                activity(v1, ActivityType.PURPOSE_SELECTED, null, t),
                activity(v1, ActivityType.ROUTE_SELECTED, null, t.plusSeconds(1))));
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.interactions()).isZero();
    assertThat(response.observedProfiles()).isZero();
    assertThat(response.countsByAction()).isEmpty();
  }

  @Test
  void artificialDemoModeUsesLowerThresholdAndLabelsData() {
    properties.getCanvas().setArtificialData(true);
    UUID v1 = UUID.randomUUID();
    Instant t = Instant.parse("2026-11-27T10:00:00Z");
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of(activity(v1, ActivityType.PURPOSE_SELECTED, null, t)));
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDate(any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.dataMode()).isEqualTo("ARTIFICIAL");
    assertThat(response.suppressionThreshold()).isEqualTo(1);
    assertThat(response.interactions()).isEqualTo(1);
    assertThat(response.observedProfiles()).isEqualTo(1);
    assertThat(response.countsByAction()).containsEntry("PURPOSE_SELECTED", 1);
  }

  @Test
  void withholdsPartialCategoryBreakdownWhenRemainderWouldLeak() {
    UUID v1 = UUID.randomUUID();
    Instant t = Instant.parse("2026-11-27T10:00:00Z");
    CulturalEvent exhibition =
        new CulturalEvent(
            "e1",
            "Exh",
            "d",
            EventCategory.EXHIBITION,
            t.plusSeconds(3600),
            null,
            List.of(),
            "Hall",
            null);
    CulturalEvent performance =
        new CulturalEvent(
            "e2",
            "Perf",
            "d",
            EventCategory.PERFORMANCE,
            t.plusSeconds(7200),
            null,
            List.of(),
            "Hall",
            null);

    List<Activity> day =
        List.of(
            activity(v1, ActivityType.EVENT_VIEWED, "e1", t),
            activity(v1, ActivityType.EVENT_VIEWED, "e1", t.plusSeconds(1)),
            activity(v1, ActivityType.EVENT_VIEWED, "e1", t.plusSeconds(2)),
            activity(v1, ActivityType.EVENT_VIEWED, "e1", t.plusSeconds(3)),
            activity(v1, ActivityType.EVENT_VIEWED, "e1", t.plusSeconds(4)),
            activity(v1, ActivityType.EVENT_VIEWED, "e2", t.plusSeconds(5)),
            activity(v1, ActivityType.EVENT_VIEWED, "e2", t.plusSeconds(6)));

    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(day);
    when(eventRepository.findById("e1")).thenReturn(Optional.of(exhibition));
    when(eventRepository.findById("e2")).thenReturn(Optional.of(performance));
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.countsByAction()).containsEntry("EVENT_VIEWED", 7);
    assertThat(response.interactions()).isEqualTo(7);
    // EXHIBITION=5 kept, PERFORMANCE=2 would leak via 7-5 — withhold categories entirely
    assertThat(response.countsByCategory()).isEmpty();
  }

  @Test
  void counterEntrancesAreSeparateFromDigitalInteractions() {
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of());
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(42L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.interactions()).isZero();
    assertThat(response.estimatedTotalVisits()).isEqualTo(42);
    assertThat(response.observedDigitalVisits()).isZero();
  }

  @Test
  void digitalVisitsArePublishedSeparatelyAndNotSummedWithCounters() {
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of());
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(100L);
    when(visitRepository.countByVisitDateAndEvidenceNot(
            any(), org.mockito.ArgumentMatchers.eq(VisitEvidence.DEMO_SIMULATED)))
        .thenReturn(7L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.estimatedTotalVisits()).isEqualTo(100);
    assertThat(response.observedDigitalVisits()).isEqualTo(7);
    assertThat(response.interactions()).isZero();
  }

  @Test
  void suppressesSmallDigitalVisitCountsInNormalMode() {
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of());
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(3L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.observedDigitalVisits()).isZero();
  }

  @Test
  void artificialModeIncludesDemoSimulatedDigitalVisits() {
    properties.getCanvas().setArtificialData(true);
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of());
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDate(any())).thenReturn(1L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");

    assertThat(response.dataMode()).isEqualTo("ARTIFICIAL");
    assertThat(response.observedDigitalVisits()).isEqualTo(1);
    assertThat(response.estimatedTotalVisits()).isNull();
  }

  @Test
  void neverReturnsPersonalFields() throws Exception {
    when(activityRepository
            .findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
                any(), any()))
        .thenReturn(List.of());
    when(sensorReadingRepository.sumEntrancesOverlappingDay(any(), any())).thenReturn(0L);
    when(visitRepository.countByVisitDateAndEvidenceNot(any(), any())).thenReturn(0L);

    CanvasAggregateResponse response = service.aggregate("2026-11-27");
    String json =
        new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(response);

    assertThat(json).doesNotContain("visitorId");
    assertThat(json).doesNotContain("email");
    assertThat(json).doesNotContain("occurredAt");
    assertThat(json).doesNotContain("favoriteIds");
  }

  private static Activity activity(
      UUID visitorId, ActivityType type, String targetId, Instant at) {
    return new Activity(
        UUID.randomUUID(), visitorId, type, ActivitySource.CLIENT, targetId, Map.of(), at);
  }
}
