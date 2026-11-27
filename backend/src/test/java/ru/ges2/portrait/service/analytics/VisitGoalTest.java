package ru.ges2.portrait.service.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import ru.ges2.portrait.domain.VisitGoal;

class VisitGoalTest {

  @Test
  void emptyPurposeRemainsUnknown() {
    assertThat(VisitGoal.fromPurpose(null)).isEqualTo(VisitGoal.UNKNOWN);
    assertThat(VisitGoal.fromPurpose("")).isEqualTo(VisitGoal.UNKNOWN);
    assertThat(VisitGoal.fromPurpose("  ")).isEqualTo(VisitGoal.UNKNOWN);
  }

  @Test
  void knownGoalsMap() {
    assertThat(VisitGoal.fromPurpose("ART")).isEqualTo(VisitGoal.ART);
    assertThat(VisitGoal.fromPurpose("leisure")).isEqualTo(VisitGoal.LEISURE);
  }
}
