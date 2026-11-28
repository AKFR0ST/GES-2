package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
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
import ru.ges2.portrait.repository.VisitRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CanvasApiIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private ActivityRepository activityRepository;
  @Autowired private SensorReadingRepository sensorReadingRepository;
  @Autowired private VisitRepository visitRepository;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @BeforeEach
  void clearActivities() {
    activityRepository.deleteAll();
    visitRepository.deleteAll();
    sensorReadingRepository.deleteAll();
  }

  @Test
  void publicCanvasReturnsAggregatesWithoutPersonalFields_andPersistsAcrossCalls()
      throws Exception {
    MvcResult empty =
        mockMvc
            .perform(get("/api/canvas"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.date").exists())
            .andExpect(jsonPath("$.revision").exists())
            .andExpect(jsonPath("$.estimatedTotalVisits").value((Object) null))
            .andExpect(jsonPath("$.observedDigitalVisits").value(0))
            .andExpect(jsonPath("$.dataMode").value("ARTIFICIAL"))
            .andExpect(jsonPath("$.interactions").value(0))
            .andReturn();

    String emptyBody = empty.getResponse().getContentAsString();
    assertThat(emptyBody).doesNotContain("visitorId");
    assertThat(emptyBody).doesNotContain("email");
    assertThat(emptyBody).doesNotContain("favoriteIds");
    assertThat(emptyBody).doesNotContain("occurredAt");

    MvcResult activated =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andReturn();
    MockCookie cookie = MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));

    String targetId =
        objectMapper
            .readTree(
                mockMvc.perform(get("/api/events")).andReturn().getResponse().getContentAsString())
            .get(0)
            .get("id")
            .asText();

    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"EVENT_VIEWED","targetId":"%s","properties":{}}
                    """
                        .formatted(UUID.randomUUID(), targetId)))
        .andExpect(status().isCreated());

    MvcResult after =
        mockMvc
            .perform(get("/api/canvas"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.interactions").value(1))
            .andExpect(jsonPath("$.observedProfiles").value(1))
            .andExpect(jsonPath("$.countsByAction.EVENT_VIEWED").value(1))
            .andReturn();

    JsonNode payload = objectMapper.readTree(after.getResponse().getContentAsString());
    assertThat(payload.has("visitorId")).isFalse();
    assertThat(payload.path("estimatedTotalVisits").isNull()).isTrue();

    String revision = payload.get("revision").asText();
    mockMvc
        .perform(get("/api/canvas"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.revision").value(revision))
        .andExpect(jsonPath("$.interactions").value(1));
  }

  @Test
  void invalidDateRejected() throws Exception {
    mockMvc
        .perform(get("/api/canvas").param("date", "27-11-2026"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error").value("invalid_date"));
  }
}
