package ru.ges2.portrait.service.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import ru.ges2.portrait.dto.analytics.AiInsightsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.CounterMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DataQuality;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DigitalCoverage;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DigitalVisitMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DwellMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.FamiliarityMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.GoalMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InsightTemplate;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InterestMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.LinkFunnelMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.UniquePhysicalVisitors;

@ExtendWith(MockitoExtension.class)
class AiInsightsServiceTest {

  @Mock private AnalyticsMetricsService analyticsMetricsService;
  @Mock private GigaChatClient gigaChatClient;

  @Test
  void withoutCredentialsReturnsTemplates() {
    when(analyticsMetricsService.build(any(), any(), eq(false))).thenReturn(sampleMetrics());
    when(gigaChatClient.isConfigured()).thenReturn(false);

    AiInsightsService service = new AiInsightsService(analyticsMetricsService, gigaChatClient);
    AiInsightsResponse response = service.insights("2026-11-01", "2026-11-27");

    assertThat(response.source()).isEqualTo("TEMPLATE");
    assertThat(response.gigachatConfigured()).isFalse();
    assertThat(response.observations()).isNotEmpty();
    assertThat(response.observations().get(0).numericBasis()).contains("observedVisits");
    assertThat(response.observations().get(0).proposedAction()).isNotBlank();
    assertThat(response.error()).isNull();
  }

  @Test
  void modelFailureFallsBackToTemplates() throws Exception {
    when(analyticsMetricsService.build(any(), any(), eq(false))).thenReturn(sampleMetrics());
    when(gigaChatClient.isConfigured()).thenReturn(true);
    when(gigaChatClient.complete(anyString(), anyString()))
        .thenThrow(new IllegalStateException("timeout"));

    AiInsightsService service = new AiInsightsService(analyticsMetricsService, gigaChatClient);
    AiInsightsResponse response = service.insights("2026-11-01", "2026-11-27");

    assertThat(response.source()).isEqualTo("TEMPLATE");
    assertThat(response.gigachatConfigured()).isTrue();
    assertThat(response.error()).contains("timeout");
  }

  @Test
  void safePayloadOmitsContacts() {
    AiInsightsService service = new AiInsightsService(analyticsMetricsService, gigaChatClient);
    Map<String, Object> payload = service.safeAggregatePayload(sampleMetrics());
    assertThat(AiInsightsService.payloadLooksSafe(payload)).isTrue();
    assertThat(payload.toString().toLowerCase()).doesNotContain("visitor@");
    assertThat(payload).containsKey("precomputedInsights");
  }

  private static AnalyticsMetricsResponse sampleMetrics() {
    return new AnalyticsMetricsResponse(
        "2026-11-01",
        "2026-11-27",
        "Europe/Moscow",
        new CounterMetrics(10L, null, null, null, null, false, false, "raw only", false, 1, false, 0),
        new DigitalVisitMetrics(3, 2, 0.0, Map.of("SELF_REPORTED", 3L), 0L, "note"),
        new UniquePhysicalVisitors(null, null, "UNAVAILABLE", "no frequency"),
        new DigitalCoverage(null, "UNAVAILABLE", false, "no denom", "NONE", null, null),
        new GoalMetrics(Map.of("UNKNOWN", 3L), 0, 3, null, true, "demo", null, 1.0, 3),
        List.of(),
        new InterestMetrics(1, 0, 0, "interest"),
        new DwellMetrics(null, 0, "UNAVAILABLE", "small sample"),
        List.of(),
        List.of(),
        new DataQuality(
            List.of("digital"),
            null,
            null,
            0,
            27,
            0,
            3,
            List.of("demo goals"),
            List.of("Do not sum metrics"),
            "NONE",
            AnalyticsMetricsService.ATTRIBUTION_RULE),
        List.of(
            new InsightTemplate(
                "t1",
                "Title",
                "Body with 3 visits",
                "observedVisits=3",
                "limit",
                "Check coverage",
                "Does coverage rise?"),
            new InsightTemplate(
                "t2",
                "Goals",
                "UNKNOWN high",
                "UNKNOWN=3 / observedVisits=3",
                "limit",
                "Ask purpose",
                null)),
        List.of(),
        new FamiliarityMetrics(Map.of("FIRST_TIME", 0L, "RETURNING", 0L, "UNKNOWN", 0L, "UNSET", 0L), 0, "test"),
        new LinkFunnelMetrics(0, 0, 0, 0, null, "test"));
  }
}
