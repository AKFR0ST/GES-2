package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockCookie;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * BUG-12: concurrent visits/activities against real PostgreSQL (Docker Testcontainers), not H2.
 * Constraint violations must recover in a fresh transaction — never re-read in an aborted TX.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class ConcurrentWritesPostgresIT {

  @Container
  @SuppressWarnings("resource")
  static PostgreSQLContainer<?> POSTGRES =
      new PostgreSQLContainer<>("postgres:16-alpine")
          .withDatabaseName("ges2")
          .withUsername("ges2")
          .withPassword("ges2");

  @DynamicPropertySource
  static void datasourceProps(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
    registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
    registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    registry.add("spring.liquibase.enabled", () -> "true");
    registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.PostgreSQLDialect");
    registry.add("ges2.admin.username", () -> "marketer");
    registry.add("ges2.admin.password", () -> "test-admin-password");
    registry.add("ges2.cookie.secure", () -> "false");
    registry.add("ges2.seed.enabled", () -> "true");
    registry.add("ges2.canvas.artificial-data", () -> "true");
    registry.add("ges2.canvas.demo-small-group-threshold", () -> "1");
    registry.add("ges2.import-config.enabled", () -> "false");
    registry.add("ges2.giga-chat.enabled", () -> "false");
  }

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
  void concurrentSameDayCheckInsCollapseToOneVisit() throws Exception {
    MockCookie cookie = activate();
    ExecutorService pool = Executors.newFixedThreadPool(8);
    List<Callable<Integer>> tasks = new ArrayList<>();
    for (int i = 0; i < 8; i++) {
      tasks.add(
          () -> {
            MvcResult result =
                mockMvc
                    .perform(
                        post("/api/visits/check-in")
                            .cookie(cookie)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(
                                "{\"voluntary\":true,\"confirmPurpose\":true,\"purpose\":\"ART\"}"))
                    .andReturn();
            return result.getResponse().getStatus();
          });
    }
    List<Future<Integer>> futures = pool.invokeAll(tasks);
    pool.shutdown();
    assertThat(pool.awaitTermination(60, TimeUnit.SECONDS)).isTrue();

    int ok = 0;
    for (Future<Integer> future : futures) {
      int status = future.get();
      assertThat(status).isIn(200, 201);
      ok++;
    }
    assertThat(ok).isEqualTo(8);

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(
            result ->
                assertThat(
                        objectMapper
                            .readTree(result.getResponse().getContentAsString())
                            .get("visits")
                            .asInt())
                    .isEqualTo(1));
  }

  @Test
  void concurrentSameActivityEventIdIsIdempotent() throws Exception {
    MockCookie cookie = activate();
    String eventId =
        objectMapper
            .readTree(
                mockMvc.perform(get("/api/events")).andReturn().getResponse().getContentAsString())
            .get(0)
            .get("id")
            .asText();
    UUID sharedEventId = UUID.randomUUID();

    ExecutorService pool = Executors.newFixedThreadPool(6);
    List<Callable<JsonNode>> tasks = new ArrayList<>();
    for (int i = 0; i < 6; i++) {
      tasks.add(
          () -> {
            MvcResult result =
                mockMvc
                    .perform(
                        post("/api/activities")
                            .cookie(cookie)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(
                                """
                                {"eventId":"%s","type":"EVENT_VIEWED","targetId":"%s","properties":{}}
                                """
                                    .formatted(sharedEventId, eventId)))
                    .andReturn();
            assertThat(result.getResponse().getStatus()).isIn(200, 201);
            return objectMapper.readTree(result.getResponse().getContentAsString());
          });
    }
    List<Future<JsonNode>> futures = pool.invokeAll(tasks);
    pool.shutdown();
    assertThat(pool.awaitTermination(60, TimeUnit.SECONDS)).isTrue();

    int created = 0;
    int duplicates = 0;
    for (Future<JsonNode> future : futures) {
      JsonNode body = future.get();
      if (body.path("duplicate").asBoolean(false)) {
        duplicates++;
      } else {
        created++;
      }
    }
    assertThat(created).isEqualTo(1);
    assertThat(duplicates).isEqualTo(5);

    mockMvc
        .perform(get("/api/visitor/stats").cookie(cookie))
        .andExpect(status().isOk())
        .andExpect(
            result ->
                assertThat(
                        objectMapper
                            .readTree(result.getResponse().getContentAsString())
                            .path("countsByAction")
                            .path("EVENT_VIEWED")
                            .asInt())
                    .isEqualTo(1));
  }
}
