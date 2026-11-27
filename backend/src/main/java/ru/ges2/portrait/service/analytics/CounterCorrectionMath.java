package ru.ges2.portrait.service.analytics;

/**
 * Counter undercount correction. Applies only when the error nature is undercount-only and {@code
 * 0 <= p < 1}: {@code corrected = raw / (1 - p)}. Sensitivity bounds use pMin/pMax — not a
 * confidence interval. Other error natures must not use this formula without justification.
 */
public final class CounterCorrectionMath {

  private CounterCorrectionMath() {}

  public record CorrectionResult(
      long rawEntrances,
      Double missedEntryShareP,
      Double correctedEstimate,
      Double sensitivityLow,
      Double sensitivityHigh,
      boolean applied,
      boolean demoMarked,
      String note) {}

  public static CorrectionResult compute(
      long rawEntrances,
      Double p,
      Double pMin,
      Double pMax,
      String errorNature,
      boolean demoMarked) {
    String nature = errorNature == null ? "" : errorNature.trim().toLowerCase();
    boolean undercountOnly = "undercount".equals(nature);
    if (!undercountOnly || p == null) {
      return new CorrectionResult(
          rawEntrances,
          p,
          null,
          null,
          null,
          false,
          demoMarked,
          undercountOnly
              ? "No missed-entry share p; raw entrances only."
              : "Correction formula not applied: error nature is not justified undercount-only.");
    }
    if (p < 0.0 || p >= 1.0) {
      return new CorrectionResult(
          rawEntrances,
          p,
          null,
          null,
          null,
          false,
          demoMarked,
          "p out of range [0,1); correction not applied.");
    }
    double corrected = rawEntrances / (1.0 - p);
    Double low = null;
    Double high = null;
    if (pMin != null && pMax != null && pMin >= 0.0 && pMax < 1.0 && pMin <= pMax) {
      // Sensitivity range from p bounds — explicitly not a statistical CI.
      high = rawEntrances / (1.0 - pMax);
      low = rawEntrances / (1.0 - pMin);
    }
    String note =
        demoMarked
            ? "DEMO correction: corrected=raw/(1-p) for undercount-only; sensitivity is not a CI."
            : "Corrected=raw/(1-p) for undercount-only missed-entry share; sensitivity is not a CI.";
    return new CorrectionResult(rawEntrances, p, corrected, low, high, true, demoMarked, note);
  }
}
