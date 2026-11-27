package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.dto.ImportResultResponse;
import ru.ges2.portrait.entity.SensorReading;
import ru.ges2.portrait.repository.SensorReadingRepository;

@ExtendWith(MockitoExtension.class)
class SensorImportServiceTest {

  @Mock private SensorReadingRepository repository;
  private SensorImportService service;

  @BeforeEach
  void setUp() {
    Ges2Properties properties = new Ges2Properties();
    service = new SensorImportService(repository, properties);
    when(repository.findBySourceOrderByIntervalStartAsc(any())).thenReturn(List.of());
    when(repository.findDistinctSources()).thenReturn(List.of("demo-counter"));
  }

  @Test
  void importsValidRowsAndReportsInvalidWithoutSilentSkip() {
    when(repository.findBySourceAndExternalId(eq("demo-counter"), any()))
        .thenReturn(Optional.empty());

    String csv =
        """
        external_id,interval_start,interval_end,entrances,exits
        i1,2026-11-27T08:00:00Z,2026-11-27T09:00:00Z,10,8
        i2,2026-11-27T09:00:00Z,2026-11-27T08:00:00Z,5,5
        i3,2026-11-27T10:00:00Z,2026-11-27T11:00:00Z,-1,0
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.accepted()).isEqualTo(1);
    assertThat(result.errors()).hasSize(2);
    verify(repository, times(1)).save(any(SensorReading.class));
  }

  @Test
  void rejectsOverlappingNewIntervals() {
    SensorReading existing =
        new SensorReading(
            UUID.randomUUID(),
            "demo-counter",
            "i1",
            Instant.parse("2026-11-27T08:00:00Z"),
            Instant.parse("2026-11-27T10:00:00Z"),
            10,
            8);
    when(repository.findBySourceAndExternalId(eq("demo-counter"), any()))
        .thenReturn(Optional.empty());
    when(repository.findBySourceOrderByIntervalStartAsc("demo-counter"))
        .thenReturn(List.of(existing));

    String csv =
        """
        external_id,interval_start,interval_end,entrances,exits
        i2,2026-11-27T09:00:00Z,2026-11-27T11:00:00Z,5,5
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.accepted()).isZero();
    assertThat(result.errors().get(0)).contains("overlaps");
    verify(repository, never()).save(any());
  }

  @Test
  void reimportSameKeyDoesNotDoubleCount() {
    SensorReading existing =
        new SensorReading(
            UUID.randomUUID(),
            "demo-counter",
            "i1",
            Instant.parse("2026-11-27T08:00:00Z"),
            Instant.parse("2026-11-27T09:00:00Z"),
            10,
            8);
    when(repository.findBySourceAndExternalId("demo-counter", "i1"))
        .thenReturn(Optional.of(existing));

    String csv =
        """
        external_id,interval_start,interval_end,entrances,exits
        i1,2026-11-27T08:00:00Z,2026-11-27T09:00:00Z,10,8
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.unchanged()).isEqualTo(1);
    assertThat(result.accepted()).isZero();
    verify(repository, never()).save(any());
  }

  @Test
  void reimportUpdatesValuesIdempotently() {
    SensorReading existing =
        new SensorReading(
            UUID.randomUUID(),
            "demo-counter",
            "i1",
            Instant.parse("2026-11-27T08:00:00Z"),
            Instant.parse("2026-11-27T09:00:00Z"),
            10,
            8);
    when(repository.findBySourceAndExternalId("demo-counter", "i1"))
        .thenReturn(Optional.of(existing));

    String csv =
        """
        external_id,interval_start,interval_end,entrances,exits
        i1,2026-11-27T08:00:00Z,2026-11-27T09:00:00Z,12,9
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.updated()).isEqualTo(1);
    ArgumentCaptor<SensorReading> captor = ArgumentCaptor.forClass(SensorReading.class);
    verify(repository).save(captor.capture());
    assertThat(captor.getValue().getEntrances()).isEqualTo(12);
  }
}
