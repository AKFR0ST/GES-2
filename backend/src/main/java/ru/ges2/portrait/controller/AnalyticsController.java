package ru.ges2.portrait.controller;

import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Marketer-gated stub. Real analytics arrive in later stages; this endpoint exists so the dashboard
 * can require Basic auth before showing any data.
 */
@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

  @GetMapping(value = "/ping", produces = MediaType.APPLICATION_JSON_VALUE)
  public Map<String, String> ping() {
    return Map.of("status", "ok", "role", "marketer", "stage", "2");
  }
}
