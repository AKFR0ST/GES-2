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

  public Optional<Map<String, Object>> load() {
    Path path = Path.of(properties.getImportConfig().getResearchConfigPath());
    if (!Files.isRegularFile(path)) {
      return Optional.empty();
    }
    try {
      JsonNode root = objectMapper.readTree(Files.readString(path));
      Map<String, Object> map = new LinkedHashMap<>();
      map.put("source", text(root, "source"));
      map.put("period", text(root, "period"));
      map.put("label", text(root, "label"));
      map.put("emulator", root.path("emulator").asBoolean(true));
      if (root.has("params") && root.get("params").isObject()) {
        map.put("params", objectMapper.convertValue(root.get("params"), Map.class));
      } else {
        map.put("params", Map.of());
      }
      // Explicit: research config is aggregate calibration only.
      map.put("personalEvents", false);
      return Optional.of(map);
    } catch (IOException ex) {
      log.warn("Failed to read research calibration at {} (emulator path)", path);
      return Optional.empty();
    }
  }

  private static String text(JsonNode root, String field) {
    JsonNode node = root.get(field);
    return node == null || node.isNull() ? null : node.asText();
  }
}
