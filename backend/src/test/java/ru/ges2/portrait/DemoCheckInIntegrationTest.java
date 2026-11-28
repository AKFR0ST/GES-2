package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"test", "demo"})
@TestPropertySource(properties = "ges2.demo-checkin.enabled=true")
class DemoCheckInIntegrationTest {

  private static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  @Autowired private MockMvc mockMvc;
  @Autowired private Ges2Properties properties;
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
  void capabilitiesExposeDemoCheckInWhenDemoAndFlag() throws Exception {
    mockMvc
        .perform(get("/api/capabilities"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.demoCheckInEnabled").value(true));
  }

  @Test
  void demoCheckInCreatesDemoSimulatedVisit_withPurpose_noDuplicateSameDay() throws Exception {
    MockCookie cookie = activate();

    mockMvc
        .perform(
            post("/api/visits/demo-check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"confirmPurpose":true,"purpose":"ART"}
                    """))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.created").value(true))
        .andExpect(jsonPath("$.evidence").value("DEMO_SIMULATED"))
        .andExpect(jsonPath("$.presence").value("DEMO_SIMULATED"))
        .andExpect(jsonPath("$.purpose").value("ART"))
        .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("не реальное")));

    mockMvc
        .perform(
            post("/api/visits/demo-check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"confirmPurpose":true,"purpose":"ART"}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.created").value(false))
        .andExpect(jsonPath("$.evidence").value("DEMO_SIMULATED"));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(1));

    assertThat(visitRepository.findAll()).hasSize(1);
    assertThat(visitRepository.findAll().getFirst().getEvidence())
        .isEqualTo(VisitEvidence.DEMO_SIMULATED);
  }

  @Test
  void demoCheckInDoesNotRaiseRealPresence_geoStillWorks() throws Exception {
    MockCookie cookie = activate();

    mockMvc
        .perform(
            post("/api/visits/demo-check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"confirmPurpose\":true,\"purpose\":\"LEISURE\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.evidence").value("DEMO_SIMULATED"));

    // Real geo path still available and raises evidence above DEMO_SIMULATED.
    grantGeolocation(cookie);
    double lat = properties.getGeofence().getCenterLat();
    double lon = properties.getGeofence().getCenterLon();
    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"latitude":%s,"longitude":%s,"accuracyMeters":15,"confirmPurpose":true,"purpose":"LEISURE"}
                    """
                        .formatted(lat, lon)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.created").value(false))
        .andExpect(jsonPath("$.evidence").value("PROBABLE_PRESENCE"));

    assertThat(visitRepository.findAll()).hasSize(1);
    assertThat(visitRepository.findAll().getFirst().getEvidence())
        .isEqualTo(VisitEvidence.PROBABLE_PRESENCE);
  }

  @Test
  void analyticsExcludesDemoSimulatedFromRealOperationalKpis() throws Exception {
    MockCookie cookie = activate();
    mockMvc
        .perform(
            post("/api/visits/demo-check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"confirmPurpose\":true,\"purpose\":\"ART\"}"))
        .andExpect(status().isCreated());

    String today = LocalDate.now(MOSCOW).toString();
    MvcResult result =
        mockMvc
            .perform(
                get("/api/analytics")
                    .param("from", today)
                    .param("to", today)
                    .with(httpBasic("marketer", "test-admin-password")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.digitalVisits.observedVisits").value(0))
            .andExpect(jsonPath("$.digitalVisits.demoSimulatedVisits").value(1))
            .andExpect(jsonPath("$.digitalVisits.evidenceBreakdown.DEMO_SIMULATED").value(1))
            .andExpect(jsonPath("$.digitalVisits.evidenceBreakdown.PROBABLE_PRESENCE").value(0))
            .andReturn();

    JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
    String assumptions = body.get("quality").get("demoAssumptions").toString();
    assertThat(assumptions).contains("DEMO_SIMULATED");
  }

  @Test
  void demoCheckInRejectsClientCoordinates_usesServerCenterOnly() throws Exception {
    MockCookie cookie = activate();
    // Far-away coords in body must be ignored; endpoint still succeeds via server center.
    mockMvc
        .perform(
            post("/api/visits/demo-check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"latitude":1.0,"longitude":1.0,"accuracyMeters":5,"confirmPurpose":true,"purpose":"OTHER"}
                    """))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.evidence").value("DEMO_SIMULATED"));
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
