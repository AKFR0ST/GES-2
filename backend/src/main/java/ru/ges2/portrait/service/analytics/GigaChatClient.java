package ru.ges2.portrait.service.analytics;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import org.springframework.stereotype.Component;
import ru.ges2.portrait.config.Ges2Properties;

/**
 * Minimal GigaChat HTTP client. TLS verification uses the JVM default trust store (never disabled).
 * Optional — without credentials the insights service uses templates only.
 */
@Component
public class GigaChatClient {

  private final Ges2Properties properties;
  private final ObjectMapper objectMapper = new ObjectMapper();
  private final HttpClient httpClient;

  public GigaChatClient(Ges2Properties properties) {
    this.properties = properties;
    // Default SSLContext → certificate verification remains on.
    this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
  }

  public boolean isConfigured() {
    return properties.getGigaChat().isConfigured();
  }

  public String complete(String systemPrompt, String userPrompt) throws Exception {
    Ges2Properties.GigaChat cfg = properties.getGigaChat();
    Duration timeout = Duration.ofMillis(Math.max(1_000, cfg.getTimeoutMs()));
    String token = fetchAccessToken(cfg, timeout);
    return chat(cfg, token, systemPrompt, userPrompt, timeout);
  }

  private String fetchAccessToken(Ges2Properties.GigaChat cfg, Duration timeout) throws Exception {
    String body = "scope=" + urlEncode(cfg.getScope());
    HttpRequest request =
        HttpRequest.newBuilder()
            .uri(URI.create(cfg.getOauthUrl()))
            .timeout(timeout)
            .header("Content-Type", "application/x-www-form-urlencoded")
            .header("Accept", "application/json")
            .header("RqUID", UUID.randomUUID().toString())
            .header("Authorization", "Basic " + cfg.getAuthorizationKey().trim())
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build();
    HttpResponse<String> response =
        httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    if (response.statusCode() < 200 || response.statusCode() >= 300) {
      throw new IllegalStateException("GigaChat OAuth HTTP " + response.statusCode());
    }
    JsonNode root = objectMapper.readTree(response.body());
    String token = text(root, "access_token");
    if (token == null || token.isBlank()) {
      throw new IllegalStateException("GigaChat OAuth missing access_token");
    }
    return token;
  }

  private String chat(
      Ges2Properties.GigaChat cfg,
      String accessToken,
      String systemPrompt,
      String userPrompt,
      Duration timeout)
      throws Exception {
    String payload =
        objectMapper.writeValueAsString(
            java.util.Map.of(
                "model",
                cfg.getModel(),
                "temperature",
                0.2,
                "messages",
                java.util.List.of(
                    java.util.Map.of("role", "system", "content", systemPrompt),
                    java.util.Map.of("role", "user", "content", userPrompt))));
    String url = trimSlash(cfg.getApiBaseUrl()) + "/chat/completions";
    HttpRequest request =
        HttpRequest.newBuilder()
            .uri(URI.create(url))
            .timeout(timeout)
            .header("Content-Type", "application/json")
            .header("Accept", "application/json")
            .header("Authorization", "Bearer " + accessToken)
            .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
            .build();
    HttpResponse<String> response =
        httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    if (response.statusCode() < 200 || response.statusCode() >= 300) {
      throw new IllegalStateException("GigaChat chat HTTP " + response.statusCode());
    }
    JsonNode root = objectMapper.readTree(response.body());
    JsonNode choices = root.path("choices");
    if (!choices.isArray() || choices.isEmpty()) {
      throw new IllegalStateException("GigaChat empty choices");
    }
    String content = choices.get(0).path("message").path("content").asText(null);
    if (content == null || content.isBlank()) {
      throw new IllegalStateException("GigaChat empty content");
    }
    return content;
  }

  private static String text(JsonNode node, String field) {
    JsonNode v = node.get(field);
    return v == null || v.isNull() ? null : v.asText();
  }

  private static String trimSlash(String url) {
    if (url == null || url.isBlank()) return "";
    return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
  }

  private static String urlEncode(String value) {
    return java.net.URLEncoder.encode(value == null ? "" : value, StandardCharsets.UTF_8);
  }
}
