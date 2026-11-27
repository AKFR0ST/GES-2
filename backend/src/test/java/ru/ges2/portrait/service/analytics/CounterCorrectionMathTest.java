package ru.ges2.portrait.service.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import ru.ges2.portrait.service.analytics.CounterCorrectionMath.CorrectionResult;

class CounterCorrectionMathTest {

  @Test
  void undercountCorrectionOnKnownFixture() {
    // raw=100, p=0.1 → corrected=100/0.9 ≈ 111.111...
    CorrectionResult result =
        CounterCorrectionMath.compute(100, 0.1, 0.05, 0.15, "undercount", false);
    assertThat(result.applied()).isTrue();
    assertThat(result.rawEntrances()).isEqualTo(100);
    assertThat(result.correctedEstimate()).isEqualTo(100.0 / 0.9);
    assertThat(result.sensitivityLow()).isEqualTo(100.0 / 0.95);
    assertThat(result.sensitivityHigh()).isEqualTo(100.0 / 0.85);
    assertThat(result.demoMarked()).isFalse();
  }

  @Test
  void missingPKeepsRawOnly() {
    CorrectionResult result =
        CounterCorrectionMath.compute(50, null, null, null, "undercount", true);
    assertThat(result.applied()).isFalse();
    assertThat(result.correctedEstimate()).isNull();
    assertThat(result.rawEntrances()).isEqualTo(50);
  }

  @Test
  void nonUndercountNatureDoesNotApplyFormula() {
    CorrectionResult result =
        CounterCorrectionMath.compute(50, 0.2, 0.1, 0.3, "overcount", false);
    assertThat(result.applied()).isFalse();
    assertThat(result.correctedEstimate()).isNull();
  }

  @Test
  void pOutOfRangeRejected() {
    CorrectionResult result =
        CounterCorrectionMath.compute(50, 1.0, null, null, "undercount", false);
    assertThat(result.applied()).isFalse();
    assertThat(result.correctedEstimate()).isNull();
  }
}
