package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockCookie;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Stage9BugFixesIntegrationTest {

  @Autowired private MockMvc mockMvc;

  private final ObjectMapper objectMapper = new ObjectMapper();

  private MockCookie activate() throws Exception {
    MvcResult activated =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andReturn();
    return MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));
  }

  @Test
  void bug01_checkInBindsPurpose_andSameDayDoesNotDuplicate() throws Exception {
    MockCookie cookie = activate();

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true,\"confirmPurpose\":true,\"purpose\":\"ART\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.created").value(true))
        .andExpect(jsonPath("$.purpose").value("ART"));

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true,\"confirmPurpose\":true,\"purpose\":\"LEISURE\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.created").value(false))
        .andExpect(jsonPath("$.purpose").value("LEISURE"));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(1));
  }

  @Test
  void bug01_skipPurposeBecomesUnknown_andPurposeAloneDoesNotCreateVisit() throws Exception {
    MockCookie cookie = activate();

    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"PURPOSE_SELECTED","properties":{"purpose":"ART"}}
                    """
                        .formatted(UUID.randomUUID())))
        .andExpect(status().isCreated());

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").value(0))
        .andExpect(jsonPath("$.countsByAction.PURPOSE_SELECTED").value(1));

    mockMvc
        .perform(
            post("/api/visits/check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"voluntary\":true,\"confirmPurpose\":true,\"purpose\":\"UNKNOWN\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.purpose").isEmpty());
  }

  @Test
  void bug03_visitorRecommendations_cookieScoped_guestIsGeneral() throws Exception {
    mockMvc
        .perform(get("/api/visitor/recommendations"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.personalized").value(false))
        .andExpect(jsonPath("$.mode").value("GENERAL"));

    MockCookie cookie = activate();
    String eventId =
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
                        .formatted(UUID.randomUUID(), eventId)))
        .andExpect(status().isCreated());
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"EVENT_FAVORITED","targetId":"%s","properties":{}}
                    """
                        .formatted(UUID.randomUUID(), eventId)))
        .andExpect(status().isCreated());
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"PURPOSE_SELECTED","properties":{"purpose":"ART"}}
                    """
                        .formatted(UUID.randomUUID())))
        .andExpect(status().isCreated());

    MvcResult personalized =
        mockMvc
            .perform(get("/api/visitor/recommendations").cookie(cookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.personalized").value(true))
            .andExpect(jsonPath("$.items").isArray())
            .andReturn();
    JsonNode items = objectMapper.readTree(personalized.getResponse().getContentAsString()).get("items");
    assertThat(items.size()).isBetween(1, 3);
    assertThat(items.get(0).get("reasonRu").asText()).isNotBlank();

    mockMvc
        .perform(
            post("/api/consents")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"PERSONALIZATION\",\"granted\":false}"))
        .andExpect(status().isOk());

    mockMvc
        .perform(get("/api/visitor/recommendations").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.personalized").value(false));
  }

  @Test
  void bug09_interestTransfersToSimilarEvents_andPadsToThree() throws Exception {
    MockCookie cookie = activate();
    JsonNode catalog =
        objectMapper.readTree(
            mockMvc.perform(get("/api/events")).andReturn().getResponse().getContentAsString());
    assertThat(catalog.isArray()).isTrue();
    assertThat(catalog.size()).isGreaterThanOrEqualTo(2);

    String seedEventId = catalog.get(0).get("id").asText();
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"EVENT_FAVORITED","targetId":"%s","properties":{}}
                    """
                        .formatted(UUID.randomUUID(), seedEventId)))
        .andExpect(status().isCreated());
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"PURPOSE_SELECTED","properties":{"purpose":"ART"}}
                    """
                        .formatted(UUID.randomUUID())))
        .andExpect(status().isCreated());

    MvcResult personalized =
        mockMvc
            .perform(get("/api/visitor/recommendations").cookie(cookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.personalized").value(true))
            .andReturn();
    JsonNode body = objectMapper.readTree(personalized.getResponse().getContentAsString());
    JsonNode items = body.get("items");
    assertThat(items.size()).isBetween(1, 3);
    assertThat(items.size()).isEqualTo(Math.min(3, catalog.size()));

    boolean sawSimilarReason = false;
    boolean sawPadReason = false;
    boolean sawOtherThanSeed = false;
    for (JsonNode item : items) {
      String reason = item.get("reasonRu").asText();
      String id = item.get("eventId").asText();
      if (!id.equals(seedEventId)) {
        sawOtherThanSeed = true;
      }
      if (reason.contains("категор")
          || reason.contains("интересам")
          || reason.contains("сценари")) {
        sawSimilarReason = true;
      }
      if (reason.contains("дополнение общей подборкой")) {
        sawPadReason = true;
      }
    }
    assertThat(sawOtherThanSeed || sawSimilarReason)
        .as("BUG-09: recommendations must transfer interest beyond the same object")
        .isTrue();
    if (items.size() == 3 && catalog.size() >= 3) {
      // When fewer than 3 personal matches, pad reasons are honest.
      assertThat(sawSimilarReason || sawPadReason || body.get("note").asText().contains("дополнены"))
          .isTrue();
    }
  }

  @Test
  void bug05_contactUpdate_andClear_requiresOwnCookie() throws Exception {
    MockCookie cookie = activate();

    mockMvc
        .perform(
            put("/api/visitor/contact")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"email\":\"visitor@example.invalid\",\"marketingConsent\":true}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.email").value("visitor@example.invalid"))
        .andExpect(jsonPath("$.consents.MARKETING").value(true));

    mockMvc
        .perform(
            put("/api/visitor/contact")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"clearContact\":true}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.email").isEmpty())
        .andExpect(jsonPath("$.consents.MARKETING").value(false));

    mockMvc
        .perform(
            put("/api/visitor/contact")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"email\":\"intruder@example.invalid\",\"marketingConsent\":true}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void bug07_viewDedupeWithinWindow_andRegisterOncePerEvent() throws Exception {
    MockCookie cookie = activate();
    String eventId =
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
                        .formatted(UUID.randomUUID(), eventId)))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.duplicate").value(false));

    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"EVENT_VIEWED","targetId":"%s","properties":{}}
                    """
                        .formatted(UUID.randomUUID(), eventId)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.duplicate").value(true));

    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"EVENT_REGISTERED","targetId":"%s","properties":{}}
                    """
                        .formatted(UUID.randomUUID(), eventId)))
        .andExpect(status().isCreated());
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"eventId":"%s","type":"EVENT_REGISTERED","targetId":"%s","properties":{}}
                    """
                        .formatted(UUID.randomUUID(), eventId)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.duplicate").value(true));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.countsByAction.EVENT_VIEWED").value(1))
        .andExpect(jsonPath("$.countsByAction.EVENT_REGISTERED").value(1));
  }
}
