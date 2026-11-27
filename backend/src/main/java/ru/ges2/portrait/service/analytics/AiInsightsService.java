package ru.ges2.portrait.service.analytics;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import ru.ges2.portrait.dto.analytics.AiInsightsResponse;
import ru.ges2.portrait.dto.analytics.AiInsightsResponse.Observation;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InsightTemplate;

/**
 * Builds marketer observations from computed aggregates only. GigaChat may phrase hypotheses; it
 * must not invent numeric facts. Without credentials or on error → template fallback.
 */
@Service
public class AiInsightsService {

  private static final Logger log = LoggerFactory.getLogger(AiInsightsService.class);

  private static final String SYSTEM =
      """
      Ты помощник маркетолога культурного пространства ГЭС-2.
      Пиши по-русски 2–3 коротких наблюдения или маркетинговых гипотезы.
      Используй ТОЛЬКО числа и факты из JSON пользователя. Не выдумывай метрики.
      Не упоминай email, visitorId, ФИО, телефоны, сырые события.
      Ответ — строго JSON-массив объектов {"title":"...","body":"...","marketingHypothesis":true|false}.
      """;

  private final AnalyticsMetricsService analyticsMetricsService;
  private final GigaChatClient gigaChatClient;
  private final ObjectMapper objectMapper = new ObjectMapper();

  public AiInsightsService(
      AnalyticsMetricsService analyticsMetricsService, GigaChatClient gigaChatClient) {
    this.analyticsMetricsService = analyticsMetricsService;
    this.gigaChatClient = gigaChatClient;
  }

  public AiInsightsResponse insights(String from, String to) {
    AnalyticsMetricsResponse metrics = analyticsMetricsService.build(from, to, false);
    List<String> limits = buildLimits(metrics);
    Map<String, Object> safePayload = safeAggregatePayload(metrics);

    if (!gigaChatClient.isConfigured()) {
      return templateResponse(metrics, limits, null, false);
    }

    try {
      String raw =
          gigaChatClient.complete(SYSTEM, objectMapper.writeValueAsString(safePayload));
      List<Observation> parsed = parseObservations(raw);
      if (parsed.isEmpty()) {
        return templateResponse(metrics, limits, "empty_model_output", true);
      }
      return new AiInsightsResponse(
          "GIGACHAT",
          metrics.from(),
          metrics.to(),
          metrics.timezone(),
          parsed.subList(0, Math.min(3, parsed.size())),
          limits,
          null,
          true);
    } catch (Exception ex) {
      log.warn("GigaChat insights failed; using templates: {}", ex.toString());
      String err =
          ex.getClass().getSimpleName()
              + (ex.getMessage() == null ? "" : (": " + truncate(ex.getMessage(), 120)));
      return templateResponse(metrics, limits, err, true);
    }
  }

  private AiInsightsResponse templateResponse(
      AnalyticsMetricsResponse metrics,
      List<String> limits,
      String error,
      boolean configured) {
    List<Observation> observations = new ArrayList<>();
    for (InsightTemplate t : metrics.insights()) {
      observations.add(new Observation(t.title(), t.body() + " " + t.limit(), false));
    }
    return new AiInsightsResponse(
        "TEMPLATE",
        metrics.from(),
        metrics.to(),
        metrics.timezone(),
        observations,
        limits,
        error,
        configured);
  }

  private List<Observation> parseObservations(String raw) throws Exception {
    String json = extractJsonArray(raw);
    List<Map<String, Object>> rows =
        objectMapper.readValue(json, new TypeReference<List<Map<String, Object>>>() {});
    List<Observation> out = new ArrayList<>();
    for (Map<String, Object> row : rows) {
      String title = stringVal(row.get("title"));
      String body = stringVal(row.get("body"));
      if (title.isBlank() || body.isBlank()) continue;
      boolean hypothesis =
          row.get("marketingHypothesis") instanceof Boolean b
              ? b
              : Boolean.parseBoolean(String.valueOf(row.get("marketingHypothesis")));
      out.add(new Observation(truncate(title, 120), truncate(body, 600), hypothesis));
    }
    return out;
  }

  private static String extractJsonArray(String raw) {
    String trimmed = raw.trim();
    int start = trimmed.indexOf('[');
    int end = trimmed.lastIndexOf(']');
    if (start >= 0 && end > start) {
      return trimmed.substring(start, end + 1);
    }
    return trimmed;
  }

  /** Aggregates + quality + sample sizes only — never contacts or ids. */
  Map<String, Object> safeAggregatePayload(AnalyticsMetricsResponse m) {
    Map<String, Object> root = new LinkedHashMap<>();
    root.put("from", m.from());
    root.put("to", m.to());
    root.put("timezone", m.timezone());
    root.put(
        "counter",
        Map.of(
            "rawEntrances", nullTo("null", m.counter().rawEntrances()),
            "correctedEstimate", nullTo("null", m.counter().correctedEstimate()),
            "demoCorrection", m.counter().demoCorrection(),
            "note", m.counter().note()));
    root.put(
        "digitalVisits",
        Map.of(
            "observedVisits", m.digitalVisits().observedVisits(),
            "uniqueObservedProfiles", m.digitalVisits().uniqueObservedProfiles(),
            "repeatProfilesShare", nullTo("null", m.digitalVisits().repeatProfilesShare()),
            "evidenceBreakdown", m.digitalVisits().evidenceBreakdown()));
    root.put(
        "coverage",
        Map.of(
            "ratio", nullTo("null", m.digitalCoverage().ratio()),
            "status", m.digitalCoverage().status(),
            "anomalyOver100", m.digitalCoverage().anomalyOver100()));
    root.put(
        "goals",
        Map.of(
            "distribution", m.goals().distributionAmongObservedVisits(),
            "knownGoals", m.goals().knownGoals(),
            "unknownGoals", m.goals().unknownGoals(),
            "demoVocabulary", m.goals().demoVocabulary()));
    root.put(
        "interest",
        Map.of(
            "eventViews", m.interest().eventViews(),
            "artworkScans", m.interest().artworkScans(),
            "qrAttributedViews", m.interest().qrAttributedViews()));
    root.put(
        "dwell",
        Map.of(
            "averageSeconds", nullTo("null", m.dwell().averageSeconds()),
            "sampleSize", m.dwell().sampleSize(),
            "status", m.dwell().status()));
    root.put(
        "quality",
        Map.of(
            "sources", m.quality().sources(),
            "daysWithCounterCoverage", m.quality().daysWithCounterCoverage(),
            "daysInPeriod", m.quality().daysInPeriod(),
            "demoAssumptions", m.quality().demoAssumptions(),
            "caveats", m.quality().caveats()));
    root.put(
        "ticketTotals",
        Map.of(
            "events",
            m.tickets().size(),
            "validatedSum",
            m.tickets().stream().mapToLong(t -> t.validated()).sum(),
            "purchasedSum",
            m.tickets().stream().mapToLong(t -> t.purchased()).sum()));
    return root;
  }

  private List<String> buildLimits(AnalyticsMetricsResponse m) {
    List<String> limits = new ArrayList<>();
    limits.add("LLM не вычисляет и не выдумывает факты — только формулирует наблюдения по агрегатам.");
    limits.add("Не суммировать счётчик, билеты и цифровые визиты.");
    limits.add("В модель не передаются email, visitorId и сырые события.");
    limits.addAll(m.quality().caveats());
    if (m.goals().demoVocabulary()) {
      limits.add("Словарь целей — временный DEMO.");
    }
    return limits;
  }

  private static Object nullTo(String placeholder, Object value) {
    return value == null ? placeholder : value;
  }

  private static String stringVal(Object v) {
    return v == null ? "" : String.valueOf(v).trim();
  }

  private static String truncate(String s, int max) {
    if (s == null) return "";
    return s.length() <= max ? s : s.substring(0, max);
  }

  /** Visible for unit tests of sanitization. */
  static boolean payloadLooksSafe(Map<String, Object> payload) {
    String json = payload.toString().toLowerCase(Locale.ROOT);
    return !json.contains("email")
        && !json.contains("visitorid")
        && !json.contains("visitor_id")
        && !json.contains("@");
  }
}
