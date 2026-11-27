package ru.ges2.portrait.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.SegmentMetric;
import ru.ges2.portrait.service.analytics.AnalyticsMetricsService;

/**
 * Marketer analytics hub. Protected by HTTP Basic (MARKETER). Public {@code /api/canvas} stays
 * separate and must not expose visitor-level data.
 */
@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

  private final AnalyticsMetricsService analyticsMetricsService;

  public AnalyticsController(AnalyticsMetricsService analyticsMetricsService) {
    this.analyticsMetricsService = analyticsMetricsService;
  }

  @GetMapping(value = "/ping", produces = MediaType.APPLICATION_JSON_VALUE)
  public Map<String, String> ping() {
    return Map.of("status", "ok", "role", "marketer", "stage", "6");
  }

  /**
   * Metrics for Europe/Moscow {@code from}/{@code to} (inclusive dates). Includes segments in the
   * same response so the dashboard can load once.
   */
  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  public AnalyticsMetricsResponse metrics(
      @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
    return analyticsMetricsService.build(from, to, true);
  }

  @GetMapping(value = "/segments", produces = MediaType.APPLICATION_JSON_VALUE)
  public Map<String, Object> segments(
      @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
    AnalyticsMetricsResponse response = analyticsMetricsService.build(from, to, true);
    List<SegmentMetric> segments = response.segments();
    return Map.of(
        "from", response.from(),
        "to", response.to(),
        "timezone", response.timezone(),
        "overlapNote",
            "A profile may appear in multiple segments when visit purposes differ across days.",
        "segments", segments);
  }
}
