package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
class VisitorCoreIntegrationTest {

  @Autowired private MockMvc mockMvc;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void guestCanSeeCatalogWithoutProfile() throws Exception {
    mockMvc
        .perform(get("/api/visitor"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.activated").value(false));

    MvcResult events =
        mockMvc
            .perform(get("/api/events"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").exists())
            .andReturn();

    JsonNode array = objectMapper.readTree(events.getResponse().getContentAsString());
    assertThat(array.isArray()).isTrue();
    assertThat(array.size()).isGreaterThanOrEqualTo(10);

    String eventId = array.get(0).get("id").asText();
    mockMvc.perform(get("/api/events/" + eventId)).andExpect(status().isOk());
  }

  @Test
  void activationIssuesCookieAndSurvivesReload_twoBrowsersStaySeparate() throws Exception {
    MvcResult first =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.activated").value(true))
            .andExpect(jsonPath("$.consents.PERSONALIZATION").value(true))
            .andReturn();

    String setCookie = first.getResponse().getHeader("Set-Cookie");
    assertThat(setCookie).isNotBlank();
    assertThat(setCookie).contains("HttpOnly");
    assertThat(setCookie).containsIgnoringCase("SameSite=Lax");
    String visitorId = objectMapper.readTree(first.getResponse().getContentAsString()).get("id").asText();
    MockCookie cookie = MockCookie.parse(setCookie);

    mockMvc
        .perform(get("/api/visitor").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.activated").value(true))
        .andExpect(jsonPath("$.id").value(visitorId));

    MvcResult second =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andReturn();
    String otherId =
        objectMapper.readTree(second.getResponse().getContentAsString()).get("id").asText();
    assertThat(otherId).isNotEqualTo(visitorId);
  }

  @Test
  void activitySaves_duplicateEventIdDoesNotDoubleStats_illegalAttendedRejected() throws Exception {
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

    UUID eventId = UUID.randomUUID();
    String body =
        """
        {"eventId":"%s","type":"EVENT_VIEWED","targetId":"%s","properties":{}}
        """
            .formatted(eventId, targetId);

    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.duplicate").value(false));

    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.duplicate").value(true));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.countsByAction.EVENT_VIEWED").value(1))
        .andExpect(jsonPath("$.visits").value(0));

    String conflictBody =
        """
        {"eventId":"%s","type":"EVENT_FAVORITED","targetId":"%s","properties":{}}
        """
            .formatted(eventId, targetId);
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(conflictBody))
        .andExpect(status().isConflict());

    String attended =
        """
        {"eventId":"%s","type":"EVENT_ATTENDED","targetId":"%s","properties":{}}
        """
            .formatted(UUID.randomUUID(), targetId);
    mockMvc
        .perform(
            post("/api/activities")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(attended))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error").value("illegal_activity_type"));
  }

  @Test
  void personalizationRevokeClearsTrail_andAnalyticsRequiresAuth() throws Exception {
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

    mockMvc
        .perform(
            post("/api/consents")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"PERSONALIZATION\",\"granted\":false}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.consents.PERSONALIZATION").value(false));

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.interactions").value(0));

    mockMvc.perform(get("/api/analytics/ping")).andExpect(status().isUnauthorized());

    mockMvc
        .perform(get("/api/analytics/ping").with(httpBasic("marketer", "test-admin-password")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.role").value("marketer"));
  }
}
