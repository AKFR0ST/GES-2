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
    List<SegmentMetric> segments) {

  public record CounterMetrics(
      Long rawEntrances,
      Double missedEntryShareP,
      Double correctedEstimate,
      Double sensitivityLow,
      Double sensitivityHigh,
      boolean correctionApplied,
      boolean demoCorrection,
      String note,
      boolean intervalOverlapDetected) {}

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
      String note) {}

  public record GoalMetrics(
      Map<String, Long> distributionAmongObservedVisits,
      long knownGoals,
      long unknownGoals,
      Double shareOfEstimatedFlow,
      boolean demoVocabulary,
      String note) {}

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
      List<String> caveats) {}

  public record InsightTemplate(String id, String title, String body, String limit) {}

  public record SegmentMetric(
      String code,
      long sizeUniqueProfiles,
      long crmReachable,
      String potentialHypothesis,
      List<String> eventTags,
      List<String> proposals,
      String note) {}
}
