package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockCookie;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AnalyticsIntegrationTest {

  private static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  @Autowired private MockMvc mockMvc;
  @Autowired private Clock clock;
  @Autowired private VisitRepository visitRepository;
  @Autowired private SensorReadingRepository sensorReadingRepository;
  @Autowired private TicketRecordRepository ticketRecordRepository;
  @Autowired private ActivityRepository activityRepository;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @BeforeEach
  void clean() {
    activityRepository.deleteAll();
    ticketRecordRepository.deleteAll();
    visitRepository.deleteAll();
    sensorReadingRepository.deleteAll();
  }

  @Test
  void analyticsRequiresMarketerAuth() throws Exception {
    mockMvc.perform(get("/api/analytics")).andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/analytics/segments")).andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/recommendations")).andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/crm/export")).andExpect(status().isUnauthorized());
    mockMvc.perform(post("/api/analytics/insights")).andExpect(status().isUnauthorized());
  }

  @Test
  void insightsWithoutGigachatKeyReturnsTemplates() throws Exception {
    LocalDate today = LocalDate.now(clock.withZone(MOSCOW));
    mockMvc
        .perform(
            post("/api/analytics/insights")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"from\":\"" + today + "\",\"to\":\"" + today + "\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.source").value("TEMPLATE"))
        .andExpect(jsonPath("$.gigachatConfigured").value(false))
        .andExpect(jsonPath("$.observations").isArray());
  }

  @Test
  void actionsAndImportsAffectSqlMetrics_missingIsNull_unknownRemains() throws Exception {
    LocalDate today = LocalDate.now(clock.withZone(MOSCOW));
    String from = today.toString();
    String to = today.toString();

    MockCookie cookie = activateWithEmail("visitor@example.com");
    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true}"))
        .andExpect(status().isCreated());

    // Empty purpose → UNKNOWN
    MvcResult empty =
        mockMvc
            .perform(
                get("/api/analytics")
                    .param("from", from)
                    .param("to", to)
                    .with(httpBasic("marketer", "test-admin-password")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.digitalVisits.observedVisits").value(1))
            .andExpect(jsonPath("$.goals.distributionAmongObservedVisits.UNKNOWN").value(1))
            .andExpect(jsonPath("$.dwell.status").value("UNAVAILABLE"))
            .andReturn();

    JsonNode body = objectMapper.readTree(empty.getResponse().getContentAsString());
    assertThat(body.get("counter").get("rawEntrances").isNull()).isTrue();
    assertThat(body.get("digitalCoverage").get("ratio").isNull()).isTrue();
    assertThat(body.get("uniquePhysicalVisitors").get("status").asText())
        .isEqualTo("Недостаточно данных");

    // Import sensor CSV — metrics update from SQL
    String dayStart = today.atStartOfDay(MOSCOW).toInstant().toString();
    String dayEnd = today.plusDays(1).atStartOfDay(MOSCOW).toInstant().toString();
    String sensors =
        """
        external_id,interval_start,interval_end,entrances,exits
        INT-A,%s,%s,90,80
        """
            .formatted(dayStart, dayEnd);
    mockMvc
        .perform(
            post("/api/import/sensors")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(sensors))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accepted").value(1));

    mockMvc
        .perform(
            get("/api/analytics")
                .param("from", from)
                .param("to", to)
                .with(httpBasic("marketer", "test-admin-password")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.counter.rawEntrances").value(90));

    // Re-import same external_id — stable (idempotent upsert)
    mockMvc
        .perform(
            post("/api/import/sensors")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(sensors))
        .andExpect(status().isOk());
    mockMvc
        .perform(
            get("/api/analytics")
                .param("from", from)
                .param("to", to)
                .with(httpBasic("marketer", "test-admin-password")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.counter.rawEntrances").value(90));

    // Bind ART purpose on check-in confirmation
    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true,\"confirmPurpose\":true,\"purpose\":\"ART\"}"))
        .andExpect(status().isOk());

    MvcResult withArt =
        mockMvc
            .perform(
                get("/api/analytics")
                    .param("from", from)
                    .param("to", to)
                    .with(httpBasic("marketer", "test-admin-password")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.goals.distributionAmongObservedVisits.ART").value(1))
            .andExpect(jsonPath("$.goals.distributionAmongObservedVisits.UNKNOWN").value(0))
            .andReturn();
    JsonNode artBody = objectMapper.readTree(withArt.getResponse().getContentAsString());
    long artSize = 0;
    for (JsonNode seg : artBody.get("segments")) {
      if ("ART".equals(seg.get("code").asText())) {
        artSize = seg.get("sizeUniqueProfiles").asLong();
      }
    }
    assertThat(artSize).isEqualTo(1);
  }

  @Test
  void unconfirmedRegistrationIsNotAttendance_andCrmExcludesWithdrawnConsent() throws Exception {
    LocalDate today = LocalDate.now(clock.withZone(MOSCOW));
    MockCookie cookie = activateWithEmail("crm@example.com");
    mockMvc
        .perform(
            post("/api/consents")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"MARKETING\",\"granted\":true}"))
        .andExpect(status().isOk());

    String visitorId =
        objectMapper
            .readTree(
                mockMvc
                    .perform(get("/api/visitor").cookie(cookie))
                    .andReturn()
                    .getResponse()
                    .getContentAsString())
            .get("id")
            .asText();
    String eventId =
        objectMapper
            .readTree(
                mockMvc.perform(get("/api/events")).andReturn().getResponse().getContentAsString())
            .get(0)
            .get("id")
            .asText();

    String registered =
        """
        external_ticket_id,event_id,status,occurred_at,visitor_ref
        REG-1,%s,REGISTERED,%s,%s
        """
            .formatted(eventId, today.atTime(12, 0).atZone(MOSCOW).toInstant(), visitorId);

    mockMvc
        .perform(
            post("/api/import/tickets")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(registered))
        .andExpect(status().isOk());

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(0));

    mockMvc
        .perform(
            get("/api/analytics")
                .param("from", today.toString())
                .param("to", today.toString())
                .with(httpBasic("marketer", "test-admin-password")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.digitalVisits.observedVisits").value(0))
        .andExpect(jsonPath("$.tickets[0].registered").value(1))
        .andExpect(jsonPath("$.tickets[0].validated").value(0));

    MvcResult csvOk =
        mockMvc
            .perform(
                get("/api/crm/export")
                    .param("from", today.toString())
                    .param("to", today.toString())
                    .with(httpBasic("marketer", "test-admin-password")))
            .andExpect(status().isOk())
            .andReturn();
    String csv = csvOk.getResponse().getContentAsString(StandardCharsets.UTF_8);
    assertThat(csv).contains("crm@example.com");

    mockMvc
        .perform(
            post("/api/consents")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"MARKETING\",\"granted\":false}"))
        .andExpect(status().isOk());

    MvcResult csvGone =
        mockMvc
            .perform(
                get("/api/crm/export")
                    .param("from", today.toString())
                    .param("to", today.toString())
                    .with(httpBasic("marketer", "test-admin-password")))
            .andExpect(status().isOk())
            .andReturn();
    assertThat(csvGone.getResponse().getContentAsString(StandardCharsets.UTF_8))
        .doesNotContain("crm@example.com");
  }

  @Test
  void recommendationsReturnUpToThreeCurrentEvents() throws Exception {
    MvcResult result =
        mockMvc
            .perform(get("/api/recommendations").with(httpBasic("marketer", "test-admin-password")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.requested").value(3))
            .andReturn();
    JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
    assertThat(body.get("returned").asInt()).isBetween(1, 3);
    assertThat(body.get("items").size()).isEqualTo(body.get("returned").asInt());
  }

  private MockCookie activateWithEmail(String email) throws Exception {
    MvcResult activated =
        mockMvc
            .perform(
                post("/api/visitor")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"email\":\"" + email + "\"}"))
            .andExpect(status().isCreated())
            .andReturn();
    return MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));
  }
}
