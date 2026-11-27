package ru.ges2.portrait.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.analytics.AiInsightsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.SegmentMetric;
import ru.ges2.portrait.service.analytics.AiInsightsService;
import ru.ges2.portrait.service.analytics.AnalyticsMetricsService;

/**
 * Marketer analytics hub. Protected by HTTP Basic (MARKETER). Public {@code /api/canvas} stays
 * separate and must not expose visitor-level data.
 */
@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

  private final AnalyticsMetricsService analyticsMetricsService;
  private final AiInsightsService aiInsightsService;

  public AnalyticsController(
      AnalyticsMetricsService analyticsMetricsService, AiInsightsService aiInsightsService) {
    this.analyticsMetricsService = analyticsMetricsService;
    this.aiInsightsService = aiInsightsService;
  }

  @GetMapping(value = "/ping", produces = MediaType.APPLICATION_JSON_VALUE)
  public Map<String, String> ping() {
    return Map.of("status", "ok", "role", "marketer", "stage", "7");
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

  /**
   * Optional GigaChat observations (admin only). Sends computed aggregates only; without API key
   * returns template insights. Disable via {@code ges2.giga-chat.enabled=false}.
   */
  @PostMapping(value = "/insights", produces = MediaType.APPLICATION_JSON_VALUE)
  public AiInsightsResponse insights(
      @RequestParam(required = false) String from,
      @RequestParam(required = false) String to,
      @RequestBody(required = false) InsightsRequest body) {
    String resolvedFrom = body != null && body.from() != null ? body.from() : from;
    String resolvedTo = body != null && body.to() != null ? body.to() : to;
    return aiInsightsService.insights(resolvedFrom, resolvedTo);
  }

  public record InsightsRequest(String from, String to) {}
}
