package ru.ges2.portrait.service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.Reader;
import java.io.StringReader;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.TicketStatus;
import ru.ges2.portrait.dto.ImportResultResponse;
import ru.ges2.portrait.entity.TicketRecord;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitorRepository;

/**
 * Idempotent ticket CSV import. {@code visitor_ref} is a pre-verified internal visitor UUID in demo
 * data — never an arbitrary CRM id. Unknown refs stay unlinked (ticket stored for event stats only).
 * Status advances from newer {@code occurred_at} without regressing from older files.
 */
@Service
public class TicketImportService {

  private final TicketRecordRepository ticketRecordRepository;
  private final VisitorRepository visitorRepository;
  private final TicketAttendanceService ticketAttendanceService;
  private final Ges2Properties properties;

  public TicketImportService(
      TicketRecordRepository ticketRecordRepository,
      VisitorRepository visitorRepository,
      TicketAttendanceService ticketAttendanceService,
      Ges2Properties properties) {
    this.ticketRecordRepository = ticketRecordRepository;
    this.visitorRepository = visitorRepository;
    this.ticketAttendanceService = ticketAttendanceService;
    this.properties = properties;
  }

  @Transactional
  public ImportResultResponse importCsv(String csv, String sourceOverride) {
    String source =
        sourceOverride != null && !sourceOverride.isBlank()
            ? sourceOverride.trim()
            : properties.getImportConfig().getDefaultTicketSource();
    List<String> errors = new ArrayList<>();
    int accepted = 0;
    int updated = 0;
    int unchanged = 0;

    List<String[]> rows = parseCsv(csv, errors);
    if (rows.isEmpty() && !errors.isEmpty()) {
      return new ImportResultResponse("tickets", source, 0, 0, 0, List.copyOf(errors));
    }

    int lineNo = 1;
    for (String[] cols : rows) {
      lineNo++;
      if (cols.length < 4) {
        errors.add(
            "line "
                + lineNo
                + ": expected columns external_ticket_id,event_id,status,occurred_at[,visitor_ref]");
        continue;
      }
      String externalTicketId = cols[0].trim();
      String eventId = cols[1].trim();
      if (externalTicketId.isEmpty() || eventId.isEmpty()) {
        errors.add("line " + lineNo + ": external_ticket_id and event_id are required");
        continue;
      }
      TicketStatus status;
      try {
        status = TicketStatus.valueOf(cols[2].trim().toUpperCase(Locale.ROOT));
      } catch (IllegalArgumentException ex) {
        errors.add(
            "line "
                + lineNo
                + ": status must be REGISTERED|PURCHASED|VALIDATED|CANCELLED");
        continue;
      }
      Instant occurredAt;
      try {
        occurredAt = Instant.parse(cols[3].trim());
      } catch (DateTimeParseException ex) {
        errors.add("line " + lineNo + ": occurred_at must be ISO-8601 instant");
        continue;
      }

      UUID visitorId = null;
      if (cols.length >= 5 && cols[4] != null && !cols[4].trim().isEmpty()) {
        String ref = cols[4].trim();
        try {
          UUID parsed = UUID.fromString(ref);
          if (visitorRepository.existsById(parsed)) {
            visitorId = parsed;
          } else {
            // Do not assign unknown ids to a random profile — keep ticket unlinked.
            errors.add(
                "line "
                    + lineNo
                    + ": visitor_ref "
                    + ref
                    + " is not a known internal visitor UUID; ticket stored without profile link");
          }
        } catch (IllegalArgumentException ex) {
          errors.add(
              "line "
                  + lineNo
                  + ": visitor_ref must be a pre-verified internal UUID (not an arbitrary CRM id); left unlinked");
        }
      }

      Optional<TicketRecord> existing =
          ticketRecordRepository.findBySourceAndExternalTicketId(source, externalTicketId);
      if (existing.isEmpty()) {
        TicketRecord created =
            new TicketRecord(
                UUID.randomUUID(), source, externalTicketId, eventId, status, occurredAt, visitorId);
        ticketRecordRepository.save(created);
        ticketAttendanceService.applyTrustedValidation(created);
        accepted++;
        continue;
      }

      TicketRecord record = existing.get();
      boolean changed = applyNewerWithoutRegress(record, eventId, status, occurredAt, visitorId, errors, lineNo);
      if (changed) {
        ticketRecordRepository.save(record);
        ticketAttendanceService.applyTrustedValidation(record);
        updated++;
      } else {
        unchanged++;
      }
    }

    return new ImportResultResponse(
        "tickets", source, accepted, updated, unchanged, List.copyOf(errors));
  }

  /**
   * Newer occurred_at may advance status / refresh fields. Older files must not regress a further
   * status (except a newer CANCELLED may cancel).
   */
  static boolean applyNewerWithoutRegress(
      TicketRecord record,
      String eventId,
      TicketStatus incomingStatus,
      Instant occurredAt,
      UUID visitorId,
      List<String> errors,
      int lineNo) {
    boolean newer = occurredAt.isAfter(record.getOccurredAt());
    boolean sameTime = occurredAt.equals(record.getOccurredAt());
    if (!newer && !sameTime) {
      // Older file — ignore status regress attempts entirely.
      return false;
    }

    boolean changed = false;
    if (!record.getEventId().equals(eventId)) {
      record.setEventId(eventId);
      changed = true;
    }

    TicketStatus current = record.getStatus();
    if (incomingStatus != current) {
      if (incomingStatus == TicketStatus.CANCELLED && newer) {
        record.setStatus(TicketStatus.CANCELLED);
        changed = true;
      } else if (current == TicketStatus.CANCELLED && incomingStatus != TicketStatus.CANCELLED) {
        if (newer) {
          record.setStatus(incomingStatus);
          changed = true;
        }
      } else if (incomingStatus.progression() >= current.progression()) {
        record.setStatus(incomingStatus);
        changed = true;
      } else if (newer) {
        errors.add(
            "line "
                + lineNo
                + ": refusing status regress "
                + current
                + " → "
                + incomingStatus
                + " for ticket "
                + record.getExternalTicketId());
      }
    }

    if (newer) {
      record.setOccurredAt(occurredAt);
      changed = true;
    }

    // Trusted link: only set when provided and currently null — never steal from another profile.
    if (visitorId != null && record.getVisitorId() == null) {
      record.setVisitorId(visitorId);
      changed = true;
    } else if (visitorId != null
        && record.getVisitorId() != null
        && !record.getVisitorId().equals(visitorId)) {
      errors.add(
          "line "
              + lineNo
              + ": visitor_ref disagrees with existing trusted link; keeping original (no profile merge)");
    }

    return changed;
  }

  static List<String[]> parseCsv(String csv, List<String> errors) {
    List<String[]> rows = new ArrayList<>();
    if (csv == null || csv.isBlank()) {
      errors.add("CSV body is empty");
      return rows;
    }
    try (BufferedReader reader = new BufferedReader(new StringReader(csv))) {
      String header = reader.readLine();
      if (header == null) {
        errors.add("CSV body is empty");
        return rows;
      }
      String[] headerCols = SensorImportService.splitCsvLine(header);
      if (!looksLikeTicketHeader(headerCols)) {
        errors.add(
            "CSV header must be external_ticket_id,event_id,status,occurred_at[,visitor_ref] (got: "
                + header.trim()
                + ")");
        return rows;
      }
      String line;
      while ((line = reader.readLine()) != null) {
        if (line.isBlank()) {
          continue;
        }
        rows.add(SensorImportService.splitCsvLine(line));
      }
    } catch (IOException ex) {
      errors.add("Failed to read CSV: " + ex.getMessage());
    }
    return rows;
  }

  private static boolean looksLikeTicketHeader(String[] cols) {
    if (cols.length < 4) {
      return false;
    }
    return "external_ticket_id".equalsIgnoreCase(cols[0].trim())
        && "event_id".equalsIgnoreCase(cols[1].trim())
        && "status".equalsIgnoreCase(cols[2].trim())
        && "occurred_at".equalsIgnoreCase(cols[3].trim());
  }

  public ImportResultResponse importReader(Reader reader, String sourceOverride) throws IOException {
    StringBuilder sb = new StringBuilder();
    try (BufferedReader br = new BufferedReader(reader)) {
      String line;
      while ((line = br.readLine()) != null) {
        sb.append(line).append('\n');
      }
    }
    return importCsv(sb.toString(), sourceOverride);
  }
}
