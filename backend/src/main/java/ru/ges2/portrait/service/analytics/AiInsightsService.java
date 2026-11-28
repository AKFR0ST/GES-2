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
 * Builds marketer observations from computed aggregates only. GigaChat may polish wording; it must
 * not invent or recompute numeric facts. Without credentials or on error → template fallback.
 */
@Service
public class AiInsightsService {

  private static final Logger log = LoggerFactory.getLogger(AiInsightsService.class);

  private static final String SYSTEM =
      """
      Ты помощник маркетолога культурного пространства ГЭС-2.
      Тебе дан JSON с уже посчитанными структурированными инсайтами (observation, numericBasis, dataLimitation, proposedAction, hypothesisCheck).
      Перефразируй ТОЛЬКО текстовые поля observation/proposedAction/dataLimitation/hypothesisCheck по-русски, кратко и ясно.
      ЗАПРЕЩЕНО: выдумывать или менять числа; добавлять причинность без данных; заявлять рост без сопоставимого прошлого периода.
      Не упоминай email, visitorId, ФИО, телефоны.
      Ответ — строго JSON-массив объектов с полями:
      title, observation, numericBasis, dataLimitation, proposedAction, hypothesisCheck (строка или null), marketingHypothesis (boolean).
      Поле numericBasis копируй без изменений из входа.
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
      List<Observation> parsed = parseObservations(raw, metrics.insights());
      if (parsed.isEmpty()) {
        return templateResponse(metrics, limits, "empty_model_output", true);
      }
      return new AiInsightsResponse(
          "GIGACHAT",
          metrics.from(),
          metrics.to(),
          metrics.timezone(),
          parsed.subList(0, Math.min(5, parsed.size())),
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
      observations.add(
          new Observation(
              t.title(),
              t.observation(),
              t.numericBasis(),
              t.dataLimitation(),
              t.proposedAction(),
              t.hypothesisCheck(),
              t.hypothesisCheck() != null && !t.hypothesisCheck().isBlank()));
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

  private List<Observation> parseObservations(String raw, List<InsightTemplate> templates)
      throws Exception {
    String json = extractJsonArray(raw);
    List<Map<String, Object>> rows =
        objectMapper.readValue(json, new TypeReference<List<Map<String, Object>>>() {});
    List<Observation> out = new ArrayList<>();
    for (int i = 0; i < rows.size(); i++) {
      Map<String, Object> row = rows.get(i);
      InsightTemplate fallback = i < templates.size() ? templates.get(i) : null;
      String title = firstNonBlank(stringVal(row.get("title")), fallback == null ? "" : fallback.title());
      String observation =
          firstNonBlank(
              stringVal(row.get("observation")),
              firstNonBlank(stringVal(row.get("body")), fallback == null ? "" : fallback.observation()));
      // Always prefer template numeric basis — model must not invent numbers.
      String numericBasis =
          fallback != null && fallback.numericBasis() != null && !fallback.numericBasis().isBlank()
              ? fallback.numericBasis()
              : stringVal(row.get("numericBasis"));
      String dataLimitation =
          firstNonBlank(
              stringVal(row.get("dataLimitation")),
              fallback == null ? "" : fallback.dataLimitation());
      String proposedAction =
          firstNonBlank(
              stringVal(row.get("proposedAction")),
              fallback == null ? "" : fallback.proposedAction());
      String hypothesisCheck = stringVal(row.get("hypothesisCheck"));
      if (hypothesisCheck.isBlank() && fallback != null) {
        hypothesisCheck = fallback.hypothesisCheck() == null ? "" : fallback.hypothesisCheck();
      }
      if (hypothesisCheck.isBlank()) {
        hypothesisCheck = null;
      }
      if (title.isBlank() || observation.isBlank()) continue;
      boolean hypothesis =
          row.get("marketingHypothesis") instanceof Boolean b
              ? b
              : Boolean.parseBoolean(String.valueOf(row.get("marketingHypothesis")));
      if (!hypothesis && hypothesisCheck != null) {
        hypothesis = true;
      }
      out.add(
          new Observation(
              truncate(title, 120),
              truncate(observation, 600),
              truncate(numericBasis, 400),
              truncate(dataLimitation, 400),
              truncate(proposedAction, 400),
              hypothesisCheck == null ? null : truncate(hypothesisCheck, 300),
              hypothesis));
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

  /** Aggregates + quality + precomputed insights — never contacts or ids. */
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
            "multiSourceUnmerged", m.counter().multiSourceUnmerged(),
            "sourceCount", m.counter().sourceCount(),
            "note", m.counter().note()));
    root.put(
        "digitalVisits",
        Map.of(
            "observedVisits", m.digitalVisits().observedVisits(),
            "uniqueObservedProfiles", m.digitalVisits().uniqueObservedProfiles(),
            "repeatProfilesShare", nullTo("null", m.digitalVisits().repeatProfilesShare()),
            "demoSimulatedVisits", m.digitalVisits().demoSimulatedVisits(),
            "evidenceBreakdown", m.digitalVisits().evidenceBreakdown()));
    root.put(
        "coverage",
        Map.of(
            "ratio", nullTo("null", m.digitalCoverage().ratio()),
            "status", m.digitalCoverage().status(),
            "periodCoverageQuality", m.digitalCoverage().periodCoverageQuality(),
            "anomalyOver100", m.digitalCoverage().anomalyOver100()));
    root.put(
        "goals",
        Map.of(
            "distribution", m.goals().distributionAmongObservedVisits(),
            "knownGoals", m.goals().knownGoals(),
            "unknownGoals", m.goals().unknownGoals(),
            "leisureShareAmongObserved", nullTo("null", m.goals().leisureShareAmongObserved()),
            "unknownShareAmongObserved", nullTo("null", m.goals().unknownShareAmongObserved()),
            "shareDenominatorObservedVisits", m.goals().shareDenominatorObservedVisits(),
            "demoVocabulary", m.goals().demoVocabulary()));
    root.put(
        "quality",
        Map.of(
            "sources", m.quality().sources(),
            "daysWithCounterCoverage", m.quality().daysWithCounterCoverage(),
            "daysInPeriod", m.quality().daysInPeriod(),
            "periodCoverageQuality", m.quality().periodCoverageQuality(),
            "demoAssumptions", m.quality().demoAssumptions(),
            "caveats", m.quality().caveats()));
    List<Map<String, Object>> insightMaps = new ArrayList<>();
    for (InsightTemplate t : m.insights()) {
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("title", t.title());
      row.put("observation", t.observation());
      row.put("numericBasis", t.numericBasis());
      row.put("dataLimitation", t.dataLimitation());
      row.put("proposedAction", t.proposedAction());
      row.put("hypothesisCheck", t.hypothesisCheck() == null ? "null" : t.hypothesisCheck());
      insightMaps.add(row);
    }
    root.put("precomputedInsights", insightMaps);
    return root;
  }

  private List<String> buildLimits(AnalyticsMetricsResponse m) {
    List<String> limits = new ArrayList<>();
    limits.add("LLM не вычисляет и не выдумывает факты — только перефразирует наблюдения по агрегатам.");
    limits.add("Не суммировать счётчик, билеты и цифровые визиты.");
    limits.add("В модель не передаются email, visitorId и сырые события.");
    limits.add("Доля LEISURE — цифровая выборка, не вся физическая аудитория.");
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

  private static String firstNonBlank(String a, String b) {
    if (a != null && !a.isBlank()) return a;
    return b == null ? "" : b;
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
