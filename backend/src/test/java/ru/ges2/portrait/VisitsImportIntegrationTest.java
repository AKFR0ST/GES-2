package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VisitsImportIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private Ges2Properties properties;
  @Autowired private VisitRepository visitRepository;
  @Autowired private SensorReadingRepository sensorReadingRepository;
  @Autowired private TicketRecordRepository ticketRecordRepository;
  @Autowired private ActivityRepository activityRepository;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @BeforeEach
  void cleanStage5Tables() {
    // Shared Spring test context + H2: clear Stage 5 side effects between methods/classes.
    activityRepository.deleteAll();
    ticketRecordRepository.deleteAll();
    visitRepository.deleteAll();
    sensorReadingRepository.deleteAll();
  }
  @Test
  void voluntaryCheckInCreatesOneVisit_repeatDoesNotDuplicate() throws Exception {
    MockCookie cookie = activate();

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.created").value(true))
        .andExpect(jsonPath("$.evidence").value("SELF_REPORTED"));

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.created").value(false))
        .andExpect(jsonPath("$.evidence").value("SELF_REPORTED"));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(1));
  }

  @Test
  void inaccurateGeoDoesNotConfirmPresence() throws Exception {
    MockCookie cookie = activate();
    grantGeolocation(cookie);

    double lat = properties.getGeofence().getCenterLat() + (120.0 / 111_320.0);
    double lon = properties.getGeofence().getCenterLon();

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"latitude":%s,"longitude":%s,"accuracyMeters":100}
                    """
                        .formatted(lat, lon)))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.error").value("uncertain_presence"));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(0));
  }

  @Test
  void geolocationDenyPathStillAllowsVoluntaryCheckIn() throws Exception {
    MockCookie cookie = activate();
    // GEOLOCATION remains false — app must still work via voluntary path
    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"latitude":55.7427,"longitude":37.6114,"accuracyMeters":10}
                    """))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.error").value("geolocation_consent_required"));

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true}"))
        .andExpect(status().isCreated());
  }

  @Test
  void sensorReimportKeepsStableTotalsOnCanvas() throws Exception {
    String csv =
        """
        external_id,interval_start,interval_end,entrances,exits
        day-a,2026-11-27T06:00:00Z,2026-11-27T18:00:00Z,25,20
        """;

    mockMvc
        .perform(
            post("/api/import/sensors")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(csv))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accepted").value(1));

    mockMvc
        .perform(
            post("/api/import/sensors")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(csv))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.unchanged").value(1))
        .andExpect(jsonPath("$.accepted").value(0));

    mockMvc
        .perform(get("/api/canvas").param("date", "2026-11-27"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.estimatedTotalVisits").value(25));
  }

  @Test
  void unconfirmedRegistrationIsNotAttendance_unknownTicketUnlinked() throws Exception {
    MockCookie cookie = activate();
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

    String registered =
        """
        external_ticket_id,event_id,status,occurred_at,visitor_ref
        REG-1,demo-event-1,REGISTERED,2026-11-27T12:00:00Z,%s
        """
            .formatted(visitorId);

    mockMvc
        .perform(
            post("/api/import/tickets")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(registered))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accepted").value(1));

    // Registration with link still does not create a visit (not VALIDATED)
    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(0));

    String unknown =
        """
        external_ticket_id,event_id,status,occurred_at,visitor_ref
        UNK-1,demo-event-1,VALIDATED,2026-11-27T13:00:00Z,00000000-0000-0000-0000-000000000099
        """;

    MvcResult unknownResult =
        mockMvc
            .perform(
                post("/api/import/tickets")
                    .with(httpBasic("marketer", "test-admin-password"))
                    .contentType(MediaType.TEXT_PLAIN)
                    .content(unknown))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accepted").value(1))
            .andReturn();

    JsonNode body = objectMapper.readTree(unknownResult.getResponse().getContentAsString());
    assertThat(body.get("errors").toString()).contains("not a known internal visitor UUID");
  }

  @Test
  void trustedValidatedTicketCreatesVisitOnce() throws Exception {
    MockCookie cookie = activate();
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

    String csv =
        """
        external_ticket_id,event_id,status,occurred_at,visitor_ref
        VAL-1,%s,VALIDATED,2026-11-27T14:00:00Z,%s
        """
            .formatted(eventId, visitorId);

    mockMvc
        .perform(
            post("/api/import/tickets")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(csv))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accepted").value(1));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(1));

    // Re-import same validated ticket — still one visit
    mockMvc
        .perform(
            post("/api/import/tickets")
                .with(httpBasic("marketer", "test-admin-password"))
                .contentType(MediaType.TEXT_PLAIN)
                .content(csv))
        .andExpect(status().isOk());

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(1));
  }

  private MockCookie activate() throws Exception {
    MvcResult activated =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andReturn();
    return MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));
  }

  private void grantGeolocation(MockCookie cookie) throws Exception {
    mockMvc
        .perform(
            post("/api/consents")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"GEOLOCATION\",\"granted\":true}"))
        .andExpect(status().isOk());
  }
}
