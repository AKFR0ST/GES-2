package ru.ges2.portrait.dto.analytics;

import java.util.List;

/** Marketer AI/template observations — hypotheses only; facts come from SQL aggregates. */
public record AiInsightsResponse(
    String source,
    String from,
    String to,
    String timezone,
    List<Observation> observations,
    List<String> limits,
    String error,
    boolean gigachatConfigured) {

  /**
   * Structured observation. GigaChat may rephrase text fields; it must not invent numeric basis.
   */
  public record Observation(
      String title,
      String observation,
      String numericBasis,
      String dataLimitation,
      String proposedAction,
      String hypothesisCheck,
      boolean marketingHypothesis) {}
}
