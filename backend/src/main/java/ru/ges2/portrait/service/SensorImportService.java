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
import ru.ges2.portrait.dto.ImportResultResponse;
import ru.ges2.portrait.entity.SensorReading;
import ru.ges2.portrait.repository.SensorReadingRepository;

/**
 * Idempotent sensor CSV import. Unique (source, external_id) prevents double-counting on re-import.
 * Observed digital visits and counter entrances are separate metrics — never summed.
 */
@Service
public class SensorImportService {

  private final SensorReadingRepository sensorReadingRepository;
  private final Ges2Properties properties;

  public SensorImportService(
      SensorReadingRepository sensorReadingRepository, Ges2Properties properties) {
    this.sensorReadingRepository = sensorReadingRepository;
    this.properties = properties;
  }

  @Transactional
  public ImportResultResponse importCsv(String csv, String sourceOverride) {
    String source =
        sourceOverride != null && !sourceOverride.isBlank()
            ? sourceOverride.trim()
            : properties.getImportConfig().getDefaultSensorSource();
    List<String> errors = new ArrayList<>();
    int accepted = 0;
    int updated = 0;
    int unchanged = 0;

    List<String[]> rows = parseCsv(csv, errors);
    if (rows.isEmpty() && !errors.isEmpty()) {
      return new ImportResultResponse("sensors", source, 0, 0, 0, List.copyOf(errors));
    }

    int lineNo = 1; // header consumed
    for (String[] cols : rows) {
      lineNo++;
      if (cols.length < 5) {
        errors.add("line " + lineNo + ": expected columns external_id,interval_start,interval_end,entrances,exits");
        continue;
      }
      String externalId = cols[0].trim();
      if (externalId.isEmpty()) {
        errors.add("line " + lineNo + ": external_id is required");
        continue;
      }
      Instant start;
      Instant end;
      try {
        start = Instant.parse(cols[1].trim());
        end = Instant.parse(cols[2].trim());
      } catch (DateTimeParseException ex) {
        errors.add("line " + lineNo + ": invalid ISO-8601 interval timestamps");
        continue;
      }
      if (!end.isAfter(start)) {
        errors.add("line " + lineNo + ": interval_end must be after interval_start");
        continue;
      }
      int entrances;
      int exits;
      try {
        entrances = Integer.parseInt(cols[3].trim());
        exits = Integer.parseInt(cols[4].trim());
      } catch (NumberFormatException ex) {
        errors.add("line " + lineNo + ": entrances/exits must be integers");
        continue;
      }
      if (entrances < 0 || exits < 0) {
        errors.add("line " + lineNo + ": entrances and exits must be non-negative");
        continue;
      }

      Optional<SensorReading> existing =
          sensorReadingRepository.findBySourceAndExternalId(source, externalId);
      if (existing.isEmpty()) {
        sensorReadingRepository.save(
            new SensorReading(UUID.randomUUID(), source, externalId, start, end, entrances, exits));
        accepted++;
      } else {
        SensorReading reading = existing.get();
        boolean same =
            reading.getIntervalStart().equals(start)
                && reading.getIntervalEnd().equals(end)
                && reading.getEntrances() == entrances
                && reading.getExits() == exits;
        if (same) {
          unchanged++;
        } else {
          reading.setIntervalStart(start);
          reading.setIntervalEnd(end);
          reading.setEntrances(entrances);
          reading.setExits(exits);
          sensorReadingRepository.save(reading);
          updated++;
        }
      }
    }

    return new ImportResultResponse(
        "sensors", source, accepted, updated, unchanged, List.copyOf(errors));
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
      String[] headerCols = splitCsvLine(header);
      if (!looksLikeSensorHeader(headerCols)) {
        errors.add(
            "CSV header must be external_id,interval_start,interval_end,entrances,exits (got: "
                + header.trim()
                + ")");
        return rows;
      }
      String line;
      while ((line = reader.readLine()) != null) {
        if (line.isBlank()) {
          continue;
        }
        rows.add(splitCsvLine(line));
      }
    } catch (IOException ex) {
      errors.add("Failed to read CSV: " + ex.getMessage());
    }
    return rows;
  }

  private static boolean looksLikeSensorHeader(String[] cols) {
    if (cols.length < 5) {
      return false;
    }
    return "external_id".equalsIgnoreCase(cols[0].trim())
        && "interval_start".equalsIgnoreCase(cols[1].trim())
        && "interval_end".equalsIgnoreCase(cols[2].trim())
        && "entrances".equalsIgnoreCase(cols[3].trim())
        && "exits".equalsIgnoreCase(cols[4].trim());
  }

  /** Minimal CSV splitter (no nested quotes beyond simple fields). */
  static String[] splitCsvLine(String line) {
    List<String> parts = new ArrayList<>();
    StringBuilder current = new StringBuilder();
    boolean inQuotes = false;
    for (int i = 0; i < line.length(); i++) {
      char c = line.charAt(i);
      if (c == '"') {
        inQuotes = !inQuotes;
        continue;
      }
      if (c == ',' && !inQuotes) {
        parts.add(current.toString());
        current.setLength(0);
        continue;
      }
      current.append(c);
    }
    parts.add(current.toString());
    return parts.toArray(String[]::new);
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

  public static String normalizeFilenameKind(String name) {
    String lower = name.toLowerCase(Locale.ROOT);
    if (lower.startsWith("sensors") || lower.contains("-sensors-") || lower.contains("_sensors_")) {
      return "sensors";
    }
    if (lower.startsWith("tickets") || lower.contains("-tickets-") || lower.contains("_tickets_")) {
      return "tickets";
    }
    return "unknown";
  }
}
