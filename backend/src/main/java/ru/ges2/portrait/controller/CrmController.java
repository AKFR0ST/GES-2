package ru.ges2.portrait.controller;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.service.analytics.CrmExportService;

/** Admin-only CRM export. No mail sends. */
@RestController
@RequestMapping("/api/crm")
public class CrmController {

  private final CrmExportService crmExportService;
  private final Clock clock;

  public CrmController(CrmExportService crmExportService, Clock clock) {
    this.crmExportService = crmExportService;
    this.clock = clock;
  }

  @GetMapping(value = "/export", produces = "text/csv")
  public ResponseEntity<byte[]> export(
      @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
    String csv = crmExportService.exportCsv(from, to, clock);
    byte[] body = csv.getBytes(StandardCharsets.UTF_8);
    return ResponseEntity.ok()
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ges2-crm-export.csv\"")
        .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
        .body(body);
  }
}
