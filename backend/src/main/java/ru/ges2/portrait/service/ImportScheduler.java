package ru.ges2.portrait.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.Locale;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.dto.ImportResultResponse;

/**
 * Scans {@code demo-data/inbox} for CSV emulators, imports idempotently, then moves files to
 * processed/ or error/. Clearly labeled demo paths — not live venue feeds.
 */
@Component
public class ImportScheduler {

  private static final Logger log = LoggerFactory.getLogger(ImportScheduler.class);

  private final Ges2Properties properties;
  private final SensorImportService sensorImportService;
  private final TicketImportService ticketImportService;

  public ImportScheduler(
      Ges2Properties properties,
      SensorImportService sensorImportService,
      TicketImportService ticketImportService) {
    this.properties = properties;
    this.sensorImportService = sensorImportService;
    this.ticketImportService = ticketImportService;
  }

  @Scheduled(fixedDelayString = "${ges2.import-config.poll-interval-ms:30000}")
  public void pollInbox() {
    if (!properties.getImportConfig().isEnabled()) {
      return;
    }
    Path inbox = Path.of(properties.getImportConfig().getInboxDir());
    Path processed = Path.of(properties.getImportConfig().getProcessedDir());
    Path error = Path.of(properties.getImportConfig().getErrorDir());
    try {
      Files.createDirectories(inbox);
      Files.createDirectories(processed);
      Files.createDirectories(error);
    } catch (IOException ex) {
      log.warn("Import emulator directories unavailable: {}", ex.getMessage());
      return;
    }

    try (Stream<Path> stream = Files.list(inbox)) {
      stream
          .filter(Files::isRegularFile)
          .filter(p -> p.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".csv"))
          .sorted()
          .forEach(file -> processFile(file, processed, error));
    } catch (IOException ex) {
      log.warn("Failed listing import inbox: {}", ex.getMessage());
    }
  }

  private void processFile(Path file, Path processed, Path error) {
    String name = file.getFileName().toString();
    String kind = SensorImportService.normalizeFilenameKind(name);
    try {
      String csv = Files.readString(file, StandardCharsets.UTF_8);
      ImportResultResponse result;
      if ("sensors".equals(kind)) {
        result = sensorImportService.importCsv(csv, null);
      } else if ("tickets".equals(kind)) {
        result = ticketImportService.importCsv(csv, null);
      } else {
        log.warn(
            "Unrecognized import emulator filename {} — move to error (prefix sensors- or tickets-)",
            name);
        move(file, error.resolve(uniqueName(name)));
        return;
      }

      boolean hardFailure = result.accepted() == 0 && result.updated() == 0 && !result.errors().isEmpty();
      if (hardFailure) {
        log.warn(
            "Import emulator {} failed validation ({} errors); moved to error/",
            name,
            result.errors().size());
        move(file, error.resolve(uniqueName(name)));
      } else {
        if (!result.errors().isEmpty()) {
          log.info(
              "Import emulator {} partially accepted with {} row errors (not silent skip)",
              name,
              result.errors().size());
        }
        move(file, processed.resolve(uniqueName(name)));
      }
    } catch (Exception ex) {
      log.warn("Import emulator {} crashed: {}", name, ex.getMessage());
      try {
        move(file, error.resolve(uniqueName(name)));
      } catch (IOException moveEx) {
        log.warn("Could not move failed import file {}: {}", name, moveEx.getMessage());
      }
    }
  }

  private static void move(Path from, Path to) throws IOException {
    Files.move(from, to, StandardCopyOption.REPLACE_EXISTING);
  }

  private static String uniqueName(String original) {
    String stamp = Instant.now().toString().replace(':', '-');
    return stamp + "_" + original;
  }
}
