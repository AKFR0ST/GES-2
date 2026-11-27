package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class SmallGroupSuppressorTest {

  @Test
  void keepsBucketsAtOrAboveThreshold() {
    Map<String, Integer> raw = new LinkedHashMap<>();
    raw.put("EXHIBITION", 8);
    raw.put("PERFORMANCE", 5);
    raw.put("GAME", 0);

    Map<String, Integer> published = SmallGroupSuppressor.suppress(raw, 5);

    assertThat(published).containsEntry("EXHIBITION", 8).containsEntry("PERFORMANCE", 5);
    assertThat(published).doesNotContainKey("GAME");
    assertThat(published).doesNotContainKey(SmallGroupSuppressor.OTHER_KEY);
  }

  @Test
  void mergesSmallBucketsIntoOtherWhenOtherMeetsThreshold() {
    Map<String, Integer> raw = Map.of("EXHIBITION", 10, "PERFORMANCE", 2, "GAME", 3);

    Map<String, Integer> published = SmallGroupSuppressor.suppress(raw, 5);

    assertThat(published).containsEntry("EXHIBITION", 10);
    assertThat(published).containsEntry(SmallGroupSuppressor.OTHER_KEY, 5);
    assertThat(published).doesNotContainKey("PERFORMANCE");
    assertThat(published).doesNotContainKey("GAME");
  }

  @Test
  void dropsOtherWhenMergedMassStillBelowThreshold() {
    Map<String, Integer> raw = Map.of("EXHIBITION", 10, "PERFORMANCE", 2, "GAME", 1);

    Map<String, Integer> published = SmallGroupSuppressor.suppress(raw, 5);

    assertThat(published).containsOnlyKeys("EXHIBITION");
    assertThat(published).containsEntry("EXHIBITION", 10);
    assertThat(SmallGroupSuppressor.sum(published)).isEqualTo(10);
  }

  @Test
  void emptyOrNullInputYieldsEmptyMap() {
    assertThat(SmallGroupSuppressor.suppress(null, 5)).isEmpty();
    assertThat(SmallGroupSuppressor.suppress(Map.of(), 5)).isEmpty();
  }
}
