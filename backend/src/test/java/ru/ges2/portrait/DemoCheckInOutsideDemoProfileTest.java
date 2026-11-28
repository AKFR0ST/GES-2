package ru.ges2.portrait;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;

/** Flag alone is insufficient — Spring profile {@code demo} is required. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "ges2.demo-checkin.enabled=true")
class DemoCheckInOutsideDemoProfileTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private VisitRepository visitRepository;
  @Autowired private SensorReadingRepository sensorReadingRepository;
  @Autowired private TicketRecordRepository ticketRecordRepository;
  @Autowired private ActivityRepository activityRepository;

  @BeforeEach
  void clean() {
    activityRepository.deleteAll();
    ticketRecordRepository.deleteAll();
    visitRepository.deleteAll();
    sensorReadingRepository.deleteAll();
  }

  @Test
  void outsideDemoProfile_capabilityFalseAndEndpointForbidden() throws Exception {
    mockMvc
        .perform(get("/api/capabilities"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.demoCheckInEnabled").value(false));

    MockCookie cookie = activate();
    mockMvc
        .perform(
            post("/api/visits/demo-check-in")
                .cookie(cookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"confirmPurpose\":true,\"purpose\":\"ART\"}"))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.error").value("demo_checkin_unavailable"));
  }

  private MockCookie activate() throws Exception {
    MvcResult activated =
        mockMvc
            .perform(post("/api/visitor").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isCreated())
            .andReturn();
    return MockCookie.parse(activated.getResponse().getHeader("Set-Cookie"));
  }
}
