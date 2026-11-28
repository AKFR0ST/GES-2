package ru.ges2.portrait;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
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
class VisitorProfileLinkIntegrationTest {

  @Autowired private MockMvc mockMvc;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void guestHasStatusGuest_activateIsTemporary_linkPreservesId_noMarketingAuto() throws Exception {
    mockMvc
        .perform(get("/api/visitor"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.activated").value(false))
        .andExpect(jsonPath("$.status").value("GUEST"));

    MvcResult activated =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("TEMPORARY"))
            .andExpect(jsonPath("$.consents.PERSONALIZATION").value(true))
            .andExpect(jsonPath("$.consents.PERSONAL_DATA").value(false))
            .andExpect(jsonPath("$.consents.MARKETING").value(false))
            .andReturn();

    MockCookie cookie = MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));
    String visitorId =
        objectMapper.readTree(activated.getResponse().getContentAsString()).get("id").asText();

    mockMvc
        .perform(
            post("/api/visitor/link-profile")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"visitor@example.invalid","familiarity":"FIRST_TIME","personalDataConsent":false}
                    """))
        .andExpect(status().isBadRequest());

    mockMvc
        .perform(
            post("/api/visitor/link-profile")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"visitor@example.invalid","familiarity":"FIRST_TIME","personalDataConsent":true}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("LINKED"))
        .andExpect(jsonPath("$.id").value(visitorId))
        .andExpect(jsonPath("$.email").value("visitor@example.invalid"))
        .andExpect(jsonPath("$.familiarity").value("FIRST_TIME"))
        .andExpect(jsonPath("$.profileLinkedAt").exists())
        .andExpect(jsonPath("$.consents.PERSONAL_DATA").value(true))
        .andExpect(jsonPath("$.consents.MARKETING").value(false));

    String firstLinkedAt =
        objectMapper
            .readTree(
                mockMvc
                    .perform(get("/api/visitor").cookie(cookie))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsString())
            .get("profileLinkedAt")
            .asText();

    // Idempotent re-save keeps UUID and original linked timestamp.
    mockMvc
        .perform(
            post("/api/visitor/link-profile")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"visitor2@example.invalid","familiarity":"RETURNING","personalDataConsent":true}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("LINKED"))
        .andExpect(jsonPath("$.id").value(visitorId))
        .andExpect(jsonPath("$.email").value("visitor2@example.invalid"))
        .andExpect(jsonPath("$.familiarity").value("RETURNING"))
        .andExpect(jsonPath("$.consents.MARKETING").value(false))
        .andExpect(jsonPath("$.profileLinkedAt").value(firstLinkedAt));

    mockMvc
        .perform(get("/api/visitor/history").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.visits").isArray())
        .andExpect(jsonPath("$.attendedEvents").isArray());
  }

  @Test
  void legacyContactEmailDoesNotAutoLink() throws Exception {
    MvcResult activated =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andReturn();
    MockCookie cookie = MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));

    mockMvc
        .perform(
            put("/api/visitor/contact")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"legacy@example.invalid","marketingConsent":false}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.email").value("legacy@example.invalid"))
        .andExpect(jsonPath("$.status").value("TEMPORARY"))
        .andExpect(jsonPath("$.profileLinkedAt").isEmpty());

    // No visitorId in body — cookie only; another browser cannot hijack.
    mockMvc
        .perform(
            post("/api/visitor/link-profile")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"legacy@example.invalid","familiarity":"UNKNOWN","personalDataConsent":true}
                    """))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void guestCannotLinkWithoutActivation() throws Exception {
    mockMvc
        .perform(
            post("/api/visitor/link-profile")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"guest@example.invalid","familiarity":"UNKNOWN","personalDataConsent":true}
                    """))
        .andExpect(status().isUnauthorized());
  }

}
