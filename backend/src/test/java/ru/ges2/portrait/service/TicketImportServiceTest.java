package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.TicketStatus;
import ru.ges2.portrait.dto.ImportResultResponse;
import ru.ges2.portrait.entity.TicketRecord;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitorRepository;

@ExtendWith(MockitoExtension.class)
class TicketImportServiceTest {

  @Mock private TicketRecordRepository ticketRecordRepository;
  @Mock private VisitorRepository visitorRepository;
  @Mock private TicketAttendanceService ticketAttendanceService;

  private TicketImportService service;

  @BeforeEach
  void setUp() {
    service =
        new TicketImportService(
            ticketRecordRepository,
            visitorRepository,
            ticketAttendanceService,
            new Ges2Properties());
  }

  @Test
  void registrationWithoutLinkDoesNotCreateAttendance() {
    when(ticketRecordRepository.findBySourceAndExternalTicketId("demo-tickets", "T1"))
        .thenReturn(Optional.empty());

    String csv =
        """
        external_ticket_id,event_id,status,occurred_at,visitor_ref
        T1,evt-1,REGISTERED,2026-11-27T12:00:00Z,
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.accepted()).isEqualTo(1);
    ArgumentCaptor<TicketRecord> captor = ArgumentCaptor.forClass(TicketRecord.class);
    verify(ticketRecordRepository).save(captor.capture());
    assertThat(captor.getValue().getVisitorId()).isNull();
    assertThat(captor.getValue().getStatus()).isEqualTo(TicketStatus.REGISTERED);
    verify(ticketAttendanceService).applyTrustedValidation(any());
  }

  @Test
  void unknownVisitorRefIsNotAssignedToRandomProfile() {
    when(ticketRecordRepository.findBySourceAndExternalTicketId("demo-tickets", "T2"))
        .thenReturn(Optional.empty());
    UUID unknown = UUID.randomUUID();
    when(visitorRepository.existsById(unknown)).thenReturn(false);

    String csv =
        """
        external_ticket_id,event_id,status,occurred_at,visitor_ref
        T2,evt-1,VALIDATED,2026-11-27T12:00:00Z,%s
        """
            .formatted(unknown);

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.accepted()).isEqualTo(1);
    assertThat(result.errors()).anyMatch(e -> e.contains("not a known internal visitor UUID"));
    ArgumentCaptor<TicketRecord> captor = ArgumentCaptor.forClass(TicketRecord.class);
    verify(ticketRecordRepository).save(captor.capture());
    assertThat(captor.getValue().getVisitorId()).isNull();
  }

  @Test
  void olderFileDoesNotRegressValidatedStatus() {
    TicketRecord existing =
        new TicketRecord(
            UUID.randomUUID(),
            "demo-tickets",
            "T3",
            "evt-1",
            TicketStatus.VALIDATED,
            Instant.parse("2026-11-27T14:00:00Z"),
            null);
    when(ticketRecordRepository.findBySourceAndExternalTicketId("demo-tickets", "T3"))
        .thenReturn(Optional.of(existing));

    String csv =
        """
        external_ticket_id,event_id,status,occurred_at
        T3,evt-1,REGISTERED,2026-11-27T10:00:00Z
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.unchanged()).isEqualTo(1);
    verify(ticketRecordRepository, never()).save(any());
    assertThat(existing.getStatus()).isEqualTo(TicketStatus.VALIDATED);
  }

  @Test
  void newerValidatedAdvancesFromRegistered() {
    TicketRecord existing =
        new TicketRecord(
            UUID.randomUUID(),
            "demo-tickets",
            "T4",
            "evt-1",
            TicketStatus.REGISTERED,
            Instant.parse("2026-11-27T10:00:00Z"),
            null);
    when(ticketRecordRepository.findBySourceAndExternalTicketId("demo-tickets", "T4"))
        .thenReturn(Optional.of(existing));

    String csv =
        """
        external_ticket_id,event_id,status,occurred_at
        T4,evt-1,VALIDATED,2026-11-27T15:00:00Z
        """;

    ImportResultResponse result = service.importCsv(csv, null);

    assertThat(result.updated()).isEqualTo(1);
    assertThat(existing.getStatus()).isEqualTo(TicketStatus.VALIDATED);
    verify(ticketAttendanceService).applyTrustedValidation(existing);
  }
}
