package ru.ges2.portrait.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import ru.ges2.portrait.service.DemoCheckInGate;

@WebMvcTest(controllers = CapabilitiesController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(CapabilitiesControllerTest.StubGateConfig.class)
class CapabilitiesControllerTest {

  @Autowired private MockMvc mockMvc;

  @Test
  void returnsDemoCheckInCapability() throws Exception {
    mockMvc
        .perform(get("/api/capabilities"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.demoCheckInEnabled").value(true));
  }

  static class StubGateConfig {
    @Bean
    DemoCheckInGate demoCheckInGate() {
      return new DemoCheckInGate(null, null) {
        @Override
        public boolean isAvailable() {
          return true;
        }
      };
    }
  }
}
