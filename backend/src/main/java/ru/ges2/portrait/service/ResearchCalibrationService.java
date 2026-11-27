package ru.ges2.portrait.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import ru.ges2.portrait.config.Ges2Properties;

/**
 * Loads a simple research/calibration JSON (source, period, params). Research aggregates are never
 * turned into personal events or visitor profiles.
 */
@Service
public class ResearchCalibrationService {

  private static final Logger log = LoggerFactory.getLogger(ResearchCalibrationService.class);

  private final Ges2Properties properties;
  private final ObjectMapper objectMapper = new ObjectMapper();

  public ResearchCalibrationService(Ges2Properties properties) {
    this.properties = properties;
  }

  public Optional<ResearchCalibration> loadTyped() {
    Path path = Path.of(properties.getImportConfig().getResearchConfigPath());
    if (!Files.isRegularFile(path)) {
      return Optional.empty();
    }
    try {
      JsonNode root = objectMapper.readTree(Files.readString(path));
      Map<String, Object> params = new LinkedHashMap<>();
      if (root.has("params") && root.get("params").isObject()) {
        params = objectMapper.convertValue(root.get("params"), Map.class);
      }
      boolean emulator = root.path("emulator").asBoolean(true);
      // Map.copyOf rejects null values; demo JSON may include explicit nulls (e.g. avgVisitFrequency).
      Map<String, Object> nonNullParams = new LinkedHashMap<>();
      for (Map.Entry<String, Object> entry : params.entrySet()) {
        if (entry.getKey() != null && entry.getValue() != null) {
          nonNullParams.put(entry.getKey(), entry.getValue());
        }
      }
      return Optional.of(
          new ResearchCalibration(
              text(root, "source"),
              text(root, "period"),
              text(root, "label"),
              emulator,
              doubleParam(params, "missedEntryShareP"),
              doubleParam(params, "missedEntrySharePMin"),
              doubleParam(params, "missedEntrySharePMax"),
              stringParam(params, "errorNature"),
              doubleParam(params, "avgVisitFrequency"),
              Map.copyOf(nonNullParams)));
    } catch (IOException ex) {
      log.warn("Failed to read research calibration at {} (emulator path)", path);
      return Optional.empty();
    }
  }

  /** Legacy map shape for {@code GET /api/import/research-calibration}. */
  public Optional<Map<String, Object>> load() {
    return loadTyped()
        .map(
            cal -> {
              Map<String, Object> map = new LinkedHashMap<>();
              map.put("source", cal.source());
              map.put("period", cal.period());
              map.put("label", cal.label());
              map.put("emulator", cal.emulator());
              map.put("params", cal.params());
              map.put("personalEvents", false);
              return map;
            });
  }

  private static String text(JsonNode root, String field) {
    JsonNode node = root.get(field);
    return node == null || node.isNull() ? null : node.asText();
  }

  private static Double doubleParam(Map<String, Object> params, String key) {
    Object value = params.get(key);
    if (value == null) {
      return null;
    }
    if (value instanceof Number number) {
      return number.doubleValue();
    }
    try {
      return Double.parseDouble(value.toString());
    } catch (NumberFormatException ex) {
      return null;
    }
  }

  private static String stringParam(Map<String, Object> params, String key) {
    Object value = params.get(key);
    return value == null ? null : value.toString();
  }
}
