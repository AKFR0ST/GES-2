package ru.ges2.portrait.service.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CrmExportServiceTest {

  @Test
  void formulaSafeEscaping() {
    assertThat(CrmExportService.escape("=CMD()")).isEqualTo("'=CMD()");
    assertThat(CrmExportService.escape("+1")).isEqualTo("'+1");
    assertThat(CrmExportService.escape("-1")).isEqualTo("'-1");
    assertThat(CrmExportService.escape("@x")).isEqualTo("'@x");
    assertThat(CrmExportService.escape("a,b")).isEqualTo("\"a,b\"");
    assertThat(CrmExportService.escape("say \"hi\"")).isEqualTo("\"say \"\"hi\"\"\"");
    assertThat(CrmExportService.escape("safe@example.com")).isEqualTo("safe@example.com");
  }
}
