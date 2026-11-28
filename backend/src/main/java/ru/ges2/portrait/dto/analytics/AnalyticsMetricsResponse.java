package ru.ges2.portrait.dto.analytics;

import java.util.List;
import java.util.Map;

/** Marketer analytics for a Moscow calendar period. Metrics come from SQL — never hardcoded KPIs. */
public record AnalyticsMetricsResponse(
    String from,
    String to,
    String timezone,
    CounterMetrics counter,
    DigitalVisitMetrics digitalVisits,
    UniquePhysicalVisitors uniquePhysicalVisitors,
    DigitalCoverage digitalCoverage,
    GoalMetrics goals,
    List<TicketEventMetrics> tickets,
    InterestMetrics interest,
    DwellMetrics dwell,
    List<DailySeriesPoint> dailySeries,
    List<PopularEventMetric> popularEvents,
    DataQuality quality,
    List<InsightTemplate> insights,
    List<SegmentMetric> segments,
    /** Stage 13.2 P1 — familiarity among LINKED profiles (not whole audience). */
    FamiliarityMetrics familiarity,
    /** Stage 13.2 P1 — TEMPORARY→LINKED funnel with honest cohort notes. */
    LinkFunnelMetrics linkFunnel) {

  public record CounterMetrics(
      Long rawEntrances,
      Double missedEntryShareP,
      Double correctedEstimate,
      Double sensitivityLow,
      Double sensitivityHigh,
      boolean correctionApplied,
      boolean demoCorrection,
      String note,
      boolean intervalOverlapDetected,
      /** Distinct sensor sources contributing to the period sum. */
      int sourceCount,
      /**
       * True when &gt;1 source contributes — sums are labeled separately; not a merged unique-entrance
       * estimate.
       */
      boolean multiSourceUnmerged,
      /** Intervals that overlap the period but are attributed to a start day outside it. */
      int intervalsAttributedOutsidePeriod) {}

  public record DigitalVisitMetrics(
      /** Real operational observed visits — excludes {@code DEMO_SIMULATED}. */
      long observedVisits,
      long uniqueObservedProfiles,
      Double repeatProfilesShare,
      Map<String, Long> evidenceBreakdown,
      /** Jury simulation visits counted separately; never as real physical presence. */
      long demoSimulatedVisits,
      String note) {}

  public record UniquePhysicalVisitors(
      Double estimate, Double avgVisitFrequencyUsed, String status, String note) {}

  public record DigitalCoverage(
      Double ratio,
      String status,
      boolean anomalyOver100,
      String note,
      /**
       * FULL / PARTIAL / NONE / UNAVAILABLE — period sensor coverage quality (separate from the
       * coverage ratio).
       */
      String periodCoverageQuality,
      /** Observed digital visits on days that also have counter attribution (comparable numerator). */
      Long comparableObservedVisits,
      /** Counter-based denominator used for the ratio (null when unavailable). */
      Double comparableEstimatedFlow) {}

  public record GoalMetrics(
      Map<String, Long> distributionAmongObservedVisits,
      long knownGoals,
      long unknownGoals,
      Double shareOfEstimatedFlow,
      boolean demoVocabulary,
      String note,
      /** LEISURE / observedVisits — digital-sample share, not whole physical audience. */
      Double leisureShareAmongObserved,
      /** UNKNOWN / observedVisits. */
      Double unknownShareAmongObserved,
      /** Denominator for leisure/unknown/repeat shares among observed digital visits. */
      long shareDenominatorObservedVisits) {}

  public record TicketEventMetrics(
      String eventId,
      long registered,
      long purchased,
      long validated,
      long cancelled,
      String note) {}

  public record InterestMetrics(
      long eventViews,
      long artworkScans,
      long qrAttributedViews,
      String note) {}

  public record DwellMetrics(
      Double averageSeconds,
      long sampleSize,
      String status,
      String note) {}

  public record DailySeriesPoint(
      String date,
      long observedVisits,
      Long rawEntrances) {}

  public record PopularEventMetric(
      String eventId,
      String title,
      long views,
      long favorites,
      long registrations,
      long purchases,
      long attended,
      String note) {}

  public record DataQuality(
      List<String> sources,
      String lastSensorImportAt,
      String lastTicketImportAt,
      int daysWithCounterCoverage,
      int daysInPeriod,
      long knownGoals,
      long unknownGoals,
      List<String> demoAssumptions,
      List<String> caveats,
      /** FULL / PARTIAL / NONE — sensor day coverage of the requested period. */
      String periodCoverageQuality,
      String attributionRule) {}

  /**
   * Structured auto-insight. Numbers come from SQL aggregates; GigaChat may polish wording only.
   */
  public record InsightTemplate(
      String id,
      String title,
      String observation,
      String numericBasis,
      String dataLimitation,
      String proposedAction,
      /** Optional concrete hypothesis to check; null when none. */
      String hypothesisCheck) {}

  public record SegmentMetric(
      String code,
      String name,
      long sizeUniqueProfiles,
      long crmReachable,
      String potentialHypothesis,
      List<String> eventTags,
      List<String> proposals,
      String note,
      /** Typical interests from observed tags when data exists; empty if none. */
      List<String> typicalInterests,
      String marketingAction,
      List<String> recommendedEvents,
      String overlapNote) {}

  /** Distribution of self-reported familiarity among LINKED profiles only. */
  public record FamiliarityMetrics(
      Map<String, Long> amongLinked,
      long linkedProfiles,
      String note) {}

  /**
   * Cookie-profile funnel. Demo-simulated visits are excluded from operational KPIs elsewhere;
   * this funnel counts digital profiles, not physical people.
   */
  public record LinkFunnelMetrics(
      long temporaryProfiles,
      long linkedProfiles,
      long activatedInPeriod,
      long linkedInPeriod,
      Double linkRateAmongActivatedInPeriod,
      String note) {}
}
