package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import ru.ges2.portrait.config.Ges2Properties;

class ResearchCalibrationServiceTest {

  @TempDir Path tempDir;

  @Test
  void loadTypedToleratesExplicitNullParams() throws Exception {
    Path file = tempDir.resolve("calibration.json");
    Files.writeString(
        file,
        """
        {
          "emulator": true,
          "source": "test",
          "period": "2026-11",
          "label": "test",
          "params": {
            "missedEntryShareP": 0.1,
            "avgVisitFrequency": null
          }
        }
        """);
    Ges2Properties properties = new Ges2Properties();
    properties.getImportConfig().setResearchConfigPath(file.toString());

    ResearchCalibration calibration =
        new ResearchCalibrationService(properties).loadTyped().orElseThrow();

    assertThat(calibration.missedEntryShareP()).isEqualTo(0.1);
    assertThat(calibration.avgVisitFrequency()).isNull();
    assertThat(calibration.params()).containsEntry("missedEntryShareP", 0.1);
    assertThat(calibration.params()).doesNotContainKey("avgVisitFrequency");
  }
}
