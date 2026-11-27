package ru.ges2.portrait;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.entity.AppMeta;
import ru.ges2.portrait.repository.AppMetaRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;
import ru.ges2.portrait.repository.VisitorRepository;
import ru.ges2.portrait.service.ArtificialScenarioSeeder;

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(
    properties = {
      "ges2.seed.scenario-enabled=true",
      "ges2.seed.scenario-days=14",
      "ges2.seed.force-reseed=false",
      "ges2.import-config.enabled=false"
    })
class ArtificialScenarioSeederTest {

  @Autowired Ges2Properties properties;
  @Autowired VisitorRepository visitorRepository;
  @Autowired VisitRepository visitRepository;
  @Autowired SensorReadingRepository sensorReadingRepository;
  @Autowired TicketRecordRepository ticketRecordRepository;
  @Autowired AppMetaRepository appMetaRepository;

  @Test
  void seedsLabeledMultiDayScenarioWithProfilesAndSources() {
    AppMeta meta = appMetaRepository.findById(ArtificialScenarioSeeder.META_KEY).orElseThrow();
    assertThat(meta.getMetaValue()).isEqualTo(ArtificialScenarioSeeder.META_VERSION);

    int days = properties.getSeed().effectiveScenarioDays();
    assertThat(days).isEqualTo(14);

    assertThat(visitorRepository.count()).isGreaterThanOrEqualTo(8);
    assertThat(visitorRepository.findAll())
        .anyMatch(v -> v.getEmail() != null && v.getEmail().endsWith("@example.invalid"));

    assertThat(visitRepository.count()).isGreaterThan(5);
    assertThat(visitRepository.findAll())
        .anyMatch(v -> v.getPurpose() == null)
        .anyMatch(v -> "ART".equals(v.getPurpose()))
        .anyMatch(v -> "LEISURE".equals(v.getPurpose()));

    assertThat(sensorReadingRepository.findDistinctSources())
        .contains(ArtificialScenarioSeeder.SENSOR_SOURCE);
    assertThat(
            sensorReadingRepository.findBySourceOrderByIntervalStartAsc(
                ArtificialScenarioSeeder.SENSOR_SOURCE))
        .hasSize(days * 2);

    assertThat(ticketRecordRepository.findDistinctSources())
        .contains(ArtificialScenarioSeeder.TICKET_SOURCE);
  }
}
