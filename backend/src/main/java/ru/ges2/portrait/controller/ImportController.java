package ru.ges2.portrait.controller;

import java.util.Map;
import java.util.Optional;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.ImportResultResponse;
import ru.ges2.portrait.service.ResearchCalibrationService;
import ru.ges2.portrait.service.SensorImportService;
import ru.ges2.portrait.service.TicketImportService;

/**
 * Protected marketer import endpoints (HTTP Basic). CSV emulators — not live venue integrations.
 */
@RestController
@RequestMapping("/api/import")
public class ImportController {

  private final SensorImportService sensorImportService;
  private final TicketImportService ticketImportService;
  private final ResearchCalibrationService researchCalibrationService;

  public ImportController(
      SensorImportService sensorImportService,
      TicketImportService ticketImportService,
      ResearchCalibrationService researchCalibrationService) {
    this.sensorImportService = sensorImportService;
    this.ticketImportService = ticketImportService;
    this.researchCalibrationService = researchCalibrationService;
  }

  @PostMapping(value = "/sensors", consumes = MediaType.TEXT_PLAIN_VALUE)
  public ResponseEntity<ImportResultResponse> importSensors(
      @RequestBody String csv, @RequestParam(required = false) String source) {
    ImportResultResponse result = sensorImportService.importCsv(normalize(csv), source);
    return ResponseEntity.ok(result);
  }

  @PostMapping(value = "/tickets", consumes = MediaType.TEXT_PLAIN_VALUE)
  public ResponseEntity<ImportResultResponse> importTickets(
      @RequestBody String csv, @RequestParam(required = false) String source) {
    ImportResultResponse result = ticketImportService.importCsv(normalize(csv), source);
    return ResponseEntity.ok(result);
  }

  @GetMapping("/research-calibration")
  public ResponseEntity<?> researchCalibration() {
    Optional<Map<String, Object>> config = researchCalibrationService.load();
    return config
        .<ResponseEntity<?>>map(ResponseEntity::ok)
        .orElseGet(
            () ->
                ResponseEntity.ok(
                    Map.of(
                        "emulator",
                        true,
                        "personalEvents",
                        false,
                        "message",
                        "No research calibration JSON loaded (demo path)")));
  }

  private static String normalize(String csv) {
    if (csv == null) {
      return "";
    }
    // Defend against accidental UTF-8 BOM from spreadsheet exports.
    if (!csv.isEmpty() && csv.charAt(0) == '\uFEFF') {
      return csv.substring(1);
    }
    return csv;
  }
}
