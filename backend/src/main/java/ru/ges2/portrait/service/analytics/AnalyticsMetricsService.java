package ru.ges2.portrait.service.analytics;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.domain.VisitGoal;
import ru.ges2.portrait.domain.VisitorFamiliarity;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.CounterMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DailySeriesPoint;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DataQuality;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DigitalCoverage;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DigitalVisitMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DwellMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.FamiliarityMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.GoalMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InsightTemplate;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InterestMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.LinkFunnelMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.PopularEventMetric;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.SegmentMetric;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.TicketEventMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.UniquePhysicalVisitors;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.VisitorRepository;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.entity.SensorReading;
import ru.ges2.portrait.entity.TicketRecord;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;
import ru.ges2.portrait.service.ResearchCalibration;
import ru.ges2.portrait.service.ResearchCalibrationService;

@Service
public class AnalyticsMetricsService {

  static final String ATTRIBUTION_RULE =
      "BUG-13: whole sensor interval attributed to Moscow calendar day of interval_start "
          + "(dashboard period totals, daily series, and collective canvas). "
          + "Never counted fully in multiple adjacent periods. Missing readings ≠ zero visitors.";

  private final VisitRepository visitRepository;
  private final SensorReadingRepository sensorReadingRepository;
  private final TicketRecordRepository ticketRecordRepository;
  private final ActivityRepository activityRepository;
  private final CulturalEventRepository eventRepository;
  private final VisitorRepository visitorRepository;
  private final SegmentAnalyticsService segmentAnalyticsService;
  private final ResearchCalibrationService researchCalibrationService;
  private final Ges2Properties properties;
  private final Clock clock;

  public AnalyticsMetricsService(
      VisitRepository visitRepository,
      SensorReadingRepository sensorReadingRepository,
      TicketRecordRepository ticketRecordRepository,
      ActivityRepository activityRepository,
      CulturalEventRepository eventRepository,
      VisitorRepository visitorRepository,
      SegmentAnalyticsService segmentAnalyticsService,
      ResearchCalibrationService researchCalibrationService,
      Ges2Properties properties,
      Clock clock) {
    this.visitRepository = visitRepository;
    this.sensorReadingRepository = sensorReadingRepository;
    this.ticketRecordRepository = ticketRecordRepository;
    this.activityRepository = activityRepository;
    this.eventRepository = eventRepository;
    this.visitorRepository = visitorRepository;
    this.segmentAnalyticsService = segmentAnalyticsService;
    this.researchCalibrationService = researchCalibrationService;
    this.properties = properties;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public AnalyticsMetricsResponse build(String fromParam, String toParam, boolean includeSegments) {
    AnalyticsPeriod period = AnalyticsPeriod.resolve(fromParam, toParam, clock);
    Optional<ResearchCalibration> calibration = researchCalibrationService.loadTyped();

    List<Visit> visits =
        visitRepository.findByVisitDateGreaterThanEqualAndVisitDateLessThanEqualOrderByVisitDateAsc(
            period.from(), period.to());
    List<SensorReading> overlapping =
        sensorReadingRepository.findOverlappingPeriod(period.startInclusive(), period.endExclusive());
    // BUG-13: attribute every interval to its Moscow start day — same rule as canvas / day series.
    List<SensorReading> attributed = new ArrayList<>();
    int outside = 0;
    for (SensorReading reading : overlapping) {
      if (period.containsVisitDate(moscowStartDay(reading))) {
        attributed.add(reading);
      } else {
        outside++;
      }
    }
    List<TicketRecord> tickets =
        ticketRecordRepository.findInPeriod(period.startInclusive(), period.endExclusive());
    List<Activity> activities =
        activityRepository.findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
            period.startInclusive(), period.endExclusive());

    List<Visit> realVisits = realPresenceVisits(visits);
    List<Visit> demoSimulated = demoSimulatedVisits(visits);

    CounterMetrics counter = buildCounter(attributed, calibration, outside);
    DigitalVisitMetrics digital = buildDigital(realVisits, demoSimulated, period);
    UniquePhysicalVisitors uniquePhysical = buildUniquePhysical(counter, calibration);
    List<DailySeriesPoint> series = buildSeries(period, realVisits, attributed);
    DigitalCoverage coverage = buildCoverage(period, realVisits, series, counter);
    GoalMetrics goals = buildGoals(realVisits, counter);
    List<TicketEventMetrics> ticketMetrics = buildTickets(tickets);
    InterestMetrics interest = buildInterest(activities);
    DwellMetrics dwell = buildDwell(realVisits);
    List<PopularEventMetric> popular = buildPopularEvents(activities);
    DataQuality quality =
        buildQuality(
            period, attributed, tickets, realVisits, demoSimulated, goals, calibration, counter, outside);
    List<InsightTemplate> insights =
        buildInsights(digital, counter, goals, coverage, uniquePhysical, quality);
    List<SegmentMetric> segments =
        includeSegments ? segmentAnalyticsService.build(period, realVisits) : List.of();
    FamiliarityMetrics familiarity = buildFamiliarity();
    LinkFunnelMetrics linkFunnel = buildLinkFunnel(period);

    return new AnalyticsMetricsResponse(
        period.from().toString(),
        period.to().toString(),
        AnalyticsPeriod.MOSCOW.getId(),
        counter,
        digital,
        uniquePhysical,
        coverage,
        goals,
        ticketMetrics,
        interest,
        dwell,
        series,
        popular,
        quality,
        insights,
        segments,
        familiarity,
        linkFunnel);
  }

  private FamiliarityMetrics buildFamiliarity() {
    Map<String, Long> amongLinked = new LinkedHashMap<>();
    for (VisitorFamiliarity value : VisitorFamiliarity.values()) {
      amongLinked.put(value.name(), 0L);
    }
    amongLinked.put("UNSET", 0L);
    List<Visitor> linked = visitorRepository.findByProfileLinkedAtIsNotNull();
    for (Visitor visitor : linked) {
      String key = visitor.getFamiliarity() == null ? "UNSET" : visitor.getFamiliarity().name();
      amongLinked.merge(key, 1L, Long::sum);
    }
    return new FamiliarityMetrics(
        amongLinked,
        linked.size(),
        "Familiarity is self-reported at link-profile time among LINKED cookie profiles only. "
            + "Not the physical audience. Legacy emails without profile_linked_at are excluded.");
  }

  private LinkFunnelMetrics buildLinkFunnel(AnalyticsPeriod period) {
    long temporary = visitorRepository.countByProfileLinkedAtIsNull();
    long linked = visitorRepository.countByProfileLinkedAtIsNotNull();
    long activatedInPeriod =
        visitorRepository.countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            period.startInclusive(), period.endExclusive());
    long linkedInPeriod =
        visitorRepository.countByProfileLinkedAtGreaterThanEqualAndProfileLinkedAtLessThan(
            period.startInclusive(), period.endExclusive());
    Double rate =
        activatedInPeriod == 0 ? null : (double) linkedInPeriod / (double) activatedInPeriod;
    return new LinkFunnelMetrics(
        temporary,
        linked,
        activatedInPeriod,
        linkedInPeriod,
        rate,
        "TEMPORARY/LINKED are browser cookie profiles, not unique people. "
            + "linkRateAmongActivatedInPeriod = linkedInPeriod / activatedInPeriod for this Moscow window. "
            + "Demo-simulated visits stay out of operational presence KPIs; this funnel is digital-only.");
  }

  private CounterMetrics buildCounter(
      List<SensorReading> sensors,
      Optional<ResearchCalibration> calibration,
      int intervalsAttributedOutsidePeriod) {
    if (sensors.isEmpty()) {
      return new CounterMetrics(
          null,
          calibration.map(ResearchCalibration::missedEntryShareP).orElse(null),
          null,
          null,
          null,
          false,
          false,
          "No counter intervals with start day in period — raw entrances unavailable (null, not 0). "
              + ATTRIBUTION_RULE
              + (intervalsAttributedOutsidePeriod > 0
                  ? " "
                      + intervalsAttributedOutsidePeriod
                      + " overlapping interval(s) attributed outside this period."
                  : ""),
          false,
          0,
          false,
          intervalsAttributedOutsidePeriod);
    }
    long raw = 0;
    boolean overlap = false;
    Map<String, List<SensorReading>> bySource =
        sensors.stream()
            .collect(Collectors.groupingBy(SensorReading::getSource, LinkedHashMap::new, Collectors.toList()));
    for (List<SensorReading> group : bySource.values()) {
      Instant prevEnd = null;
      for (SensorReading reading : group) {
        raw += reading.getEntrances();
        if (prevEnd != null && reading.getIntervalStart().isBefore(prevEnd)) {
          overlap = true;
        }
        if (prevEnd == null || reading.getIntervalEnd().isAfter(prevEnd)) {
          prevEnd = reading.getIntervalEnd();
        }
      }
    }

    int sourceCount = bySource.size();
    boolean multiSource = sourceCount > 1;

    boolean emulator = calibration.map(ResearchCalibration::emulator).orElse(true);
    Double p = calibration.map(ResearchCalibration::missedEntryShareP).orElse(null);
    Double pMin = calibration.map(ResearchCalibration::missedEntrySharePMin).orElse(null);
    Double pMax = calibration.map(ResearchCalibration::missedEntrySharePMax).orElse(null);
    String nature = calibration.map(ResearchCalibration::errorNature).orElse(null);

    boolean demoMarked = emulator || calibration.isEmpty();
    var result = CounterCorrectionMath.compute(raw, p, pMin, pMax, nature, demoMarked);
    String note = result.note() + " " + ATTRIBUTION_RULE;
    if (overlap) {
      note =
          note
              + " Interval overlap detected within a source — sum is of imported interval keys; treat with caution.";
    }
    if (multiSource) {
      note =
          note
              + " Multiple sources ("
              + sourceCount
              + ") summed with labels — not auto-merged as alternate measures of the same entrance.";
    }
    if (intervalsAttributedOutsidePeriod > 0) {
      note =
          note
              + " "
              + intervalsAttributedOutsidePeriod
              + " overlapping interval(s) start outside period and are excluded here.";
    }
    return new CounterMetrics(
        result.rawEntrances(),
        result.missedEntryShareP(),
        result.correctedEstimate(),
        result.sensitivityLow(),
        result.sensitivityHigh(),
        result.applied(),
        result.demoMarked(),
        note,
        overlap,
        sourceCount,
        multiSource,
        intervalsAttributedOutsidePeriod);
  }

  private static List<Visit> realPresenceVisits(List<Visit> visits) {
    return visits.stream().filter(v -> v.getEvidence() != VisitEvidence.DEMO_SIMULATED).toList();
  }

  private static List<Visit> demoSimulatedVisits(List<Visit> visits) {
    return visits.stream().filter(v -> v.getEvidence() == VisitEvidence.DEMO_SIMULATED).toList();
  }

  private static LocalDate moscowStartDay(SensorReading reading) {
    return reading.getIntervalStart().atZone(AnalyticsPeriod.MOSCOW).toLocalDate();
  }

  private DigitalVisitMetrics buildDigital(
      List<Visit> realVisits, List<Visit> demoSimulated, AnalyticsPeriod period) {
    Map<String, Long> evidence = new LinkedHashMap<>();
    for (VisitEvidence e : VisitEvidence.values()) {
      evidence.put(e.name(), 0L);
    }
    Set<UUID> profiles = new LinkedHashSet<>();
    for (Visit visit : realVisits) {
      profiles.add(visit.getVisitorId());
      evidence.merge(visit.getEvidence().name(), 1L, Long::sum);
    }
    for (Visit visit : demoSimulated) {
      evidence.merge(visit.getEvidence().name(), 1L, Long::sum);
    }
    long unique = profiles.size();
    Map<UUID, Set<LocalDate>> daysByVisitor = new LinkedHashMap<>();
    for (Visit visit : realVisits) {
      daysByVisitor
          .computeIfAbsent(visit.getVisitorId(), id -> new LinkedHashSet<>())
          .add(visit.getVisitDate());
    }
    long repeats = daysByVisitor.values().stream().filter(days -> days.size() >= 2).count();
    Double repeatShare = unique == 0 ? null : (double) repeats / (double) unique;
    return new DigitalVisitMetrics(
        realVisits.size(),
        unique,
        repeatShare,
        evidence,
        demoSimulated.size(),
        "Observed digital visits exclude DEMO_SIMULATED from operational KPIs (one profile + Moscow day). "
            + "demoSimulatedVisits are Stage 11.1 jury simulations — labeled DEMO, not real physical presence. "
            + "SELF_REPORTED/PROBABLE_PRESENCE are weaker than TICKET_VALIDATED. "
            + "DEMO_SIMULATED never raises real-presence confidence. Period "
            + period.from()
            + ".."
            + period.to()
            + ".");
  }

  private UniquePhysicalVisitors buildUniquePhysical(
      CounterMetrics counter, Optional<ResearchCalibration> calibration) {
    Double freq = properties.getAnalytics().getAvgVisitFrequency();
    if (freq == null) {
      freq = calibration.map(ResearchCalibration::avgVisitFrequency).orElse(null);
    }
    if (freq == null || freq <= 0) {
      return new UniquePhysicalVisitors(
          null,
          null,
          "Недостаточно данных",
          "Unique physical visitors require a justified average visit frequency for a comparable period. Cookies/app sample are not substituted.");
    }
    if (counter.multiSourceUnmerged()) {
      return new UniquePhysicalVisitors(
          null,
          freq,
          "Недостаточно данных",
          "Multiple counter sources without linkage — no fake merged unique-physical estimate. "
              + counter.note());
    }
    Double denominator =
        counter.correctedEstimate() != null
            ? counter.correctedEstimate()
            : (counter.rawEntrances() == null ? null : counter.rawEntrances().doubleValue());
    if (denominator == null) {
      return new UniquePhysicalVisitors(
          null,
          freq,
          "Недостаточно данных",
          "No counter entrances in period; unique physical visitors unavailable.");
    }
    return new UniquePhysicalVisitors(
        denominator / freq,
        freq,
        "ESTIMATED",
        "corrected_or_raw / avgVisitFrequency. Frequency must be justified for a comparable period.");
  }

  private DigitalCoverage buildCoverage(
      AnalyticsPeriod period,
      List<Visit> realVisits,
      List<DailySeriesPoint> series,
      CounterMetrics counter) {
    int daysInPeriod = (int) period.from().until(period.to()).getDays() + 1;
    int daysCovered =
        (int) series.stream().filter(p -> p.rawEntrances() != null).count();
    String coverageQuality =
        daysCovered == 0 ? "NONE" : (daysCovered >= daysInPeriod ? "FULL" : "PARTIAL");

    if (counter.multiSourceUnmerged()) {
      return new DigitalCoverage(
          null,
          "UNAVAILABLE",
          false,
          "Source linkage unknown across multiple counters — coverage ratio withheld (no fake merged denominator). "
              + "Period coverage quality: "
              + coverageQuality
              + " ("
              + daysCovered
              + "/"
              + daysInPeriod
              + ").",
          coverageQuality,
          null,
          null);
    }

    long comparableVisits = 0;
    long comparableEntrances = 0;
    for (DailySeriesPoint point : series) {
      if (point.rawEntrances() != null) {
        comparableVisits += point.observedVisits();
        comparableEntrances += point.rawEntrances();
      }
    }

    Double estimatedFlow = null;
    if (comparableEntrances > 0) {
      // Prefer comparable days only; apply same correction factor as period counter when present.
      if (counter.correctedEstimate() != null
          && counter.rawEntrances() != null
          && counter.rawEntrances() > 0) {
        double factor = counter.correctedEstimate() / counter.rawEntrances().doubleValue();
        estimatedFlow = comparableEntrances * factor;
      } else {
        estimatedFlow = (double) comparableEntrances;
      }
    }

    if (estimatedFlow == null || estimatedFlow <= 0) {
      return new DigitalCoverage(
          null,
          "UNAVAILABLE",
          false,
          "Denominator unavailable — coverage is null, not 0%. Missing sensor readings ≠ zero visitors. "
              + "Period coverage quality: "
              + coverageQuality
              + " ("
              + daysCovered
              + "/"
              + daysInPeriod
              + ").",
          coverageQuality,
          daysCovered == 0 ? null : comparableVisits,
          null);
    }

    double ratio = comparableVisits / estimatedFlow;
    boolean anomaly = ratio > 1.0;
    boolean preliminary = !"FULL".equals(coverageQuality);
    String status = anomaly ? "ANOMALY" : (preliminary ? "PRELIMINARY" : "OK");
    long weak =
        realVisits.stream()
            .filter(
                v ->
                    v.getEvidence() == VisitEvidence.SELF_REPORTED
                        || v.getEvidence() == VisitEvidence.PROBABLE_PRESENCE)
            .count();
    String note =
        "Coverage uses comparable days only (digital visits on days with counter attribution / estimated flow on those days). "
            + "Numerator="
            + comparableVisits
            + ", denominator≈"
            + String.format(Locale.ROOT, "%.1f", estimatedFlow)
            + ". Period coverage quality: "
            + coverageQuality
            + " ("
            + daysCovered
            + "/"
            + daysInPeriod
            + "). Weak evidence count="
            + weak
            + "."
            + (preliminary
                ? " Partial sensor coverage — marked PRELIMINARY; do not treat as full-period physical comparison."
                : "")
            + (anomaly ? " Coverage >100% marked as anomaly (not clamped)." : "");
    return new DigitalCoverage(
        ratio, status, anomaly, note, coverageQuality, comparableVisits, estimatedFlow);
  }

  private GoalMetrics buildGoals(List<Visit> visits, CounterMetrics counter) {
    Map<String, Long> dist = new LinkedHashMap<>();
    for (VisitGoal goal : VisitGoal.values()) {
      dist.put(goal.name(), 0L);
    }
    long known = 0;
    long unknown = 0;
    for (Visit visit : visits) {
      VisitGoal goal = VisitGoal.fromPurpose(visit.getPurpose());
      dist.merge(goal.name(), 1L, Long::sum);
      if (goal == VisitGoal.UNKNOWN) {
        unknown++;
      } else {
        known++;
      }
    }
    long denom = visits.size();
    Double leisureShare = denom == 0 ? null : dist.getOrDefault("LEISURE", 0L) / (double) denom;
    Double unknownShare = denom == 0 ? null : unknown / (double) denom;
    Double share = null;
    Double estimated =
        counter.correctedEstimate() != null
            ? counter.correctedEstimate()
            : (counter.rawEntrances() == null ? null : counter.rawEntrances().doubleValue());
    if (estimated != null && estimated > 0 && !visits.isEmpty() && !counter.multiSourceUnmerged()) {
      share = known / estimated;
    }
    boolean demo = properties.getAnalytics().isDemoGoals();
    return new GoalMetrics(
        dist,
        known,
        unknown,
        share,
        demo,
        "Only visit-linked primary goals among observed digital visits; empty purpose → UNKNOWN. "
            + "leisureShareAmongObserved / unknownShareAmongObserved use denominator=observedVisits (digital sample) — "
            + "never present as whole physical audience share. Online intents (PURPOSE_SELECTED without visit bind) are not mixed in. "
            + (demo
                ? "Goal vocabulary (ART/LEISURE/…) is temporary DEMO until case-owner data."
                : "Goal vocabulary from case-owner config.")
            + " Family composition ≠ goal.",
        leisureShare,
        unknownShare,
        denom);
  }

  private List<TicketEventMetrics> buildTickets(List<TicketRecord> tickets) {
    Map<String, long[]> byEvent = new TreeMap<>();
    for (TicketRecord ticket : tickets) {
      long[] counts = byEvent.computeIfAbsent(ticket.getEventId(), id -> new long[4]);
      switch (ticket.getStatus()) {
        case REGISTERED -> counts[0]++;
        case PURCHASED -> counts[1]++;
        case VALIDATED -> counts[2]++;
        case CANCELLED -> counts[3]++;
      }
    }
    List<TicketEventMetrics> list = new ArrayList<>();
    for (Map.Entry<String, long[]> e : byEvent.entrySet()) {
      long[] c = e.getValue();
      list.add(
          new TicketEventMetrics(
              e.getKey(),
              c[0],
              c[1],
              c[2],
              c[3],
              "Registrations/purchases vs VALIDATED kept separate; never summed with general entrances. Unconfirmed registration ≠ attendance."));
    }
    return list;
  }

  private InterestMetrics buildInterest(List<Activity> activities) {
    long views = 0;
    long scans = 0;
    long qr = 0;
    for (Activity activity : activities) {
      if (activity.getType() == ActivityType.EVENT_VIEWED
          || activity.getType() == ActivityType.ARTWORK_VIEWED) {
        views++;
        Object source = activity.getProperties().get("source");
        if (source != null && "qr".equalsIgnoreCase(source.toString())) {
          qr++;
        }
      }
      if (activity.getType() == ActivityType.ARTWORK_SCANNED) {
        scans++;
        qr++;
      }
    }
    return new InterestMetrics(
        views,
        scans,
        qr,
        "QR/views = interest/interactions, not zone load. Never summed with counter entrances.");
  }

  private DwellMetrics buildDwell(List<Visit> visits) {
    List<Long> samples = new ArrayList<>();
    for (Visit visit : visits) {
      if (visit.getStartedAt() != null && visit.getEndedAt() != null) {
        long seconds =
            Math.max(0, Duration.between(visit.getStartedAt(), visit.getEndedAt()).getSeconds());
        samples.add(seconds);
      }
    }
    int min = properties.getAnalytics().getDwellMinSample();
    if (samples.size() < min) {
      return new DwellMetrics(
          null,
          samples.size(),
          "UNAVAILABLE",
          "Dwell requires enough start/end pairs (min="
              + min
              + "); sample="
              + samples.size()
              + ". Estimate is for observed subsample only.");
    }
    double avg = samples.stream().mapToLong(Long::longValue).average().orElse(0);
    return new DwellMetrics(
        avg,
        samples.size(),
        "OK",
        "Average dwell for observed subsample with start and end — not whole audience.");
  }

  private List<DailySeriesPoint> buildSeries(
      AnalyticsPeriod period, List<Visit> visits, List<SensorReading> attributedSensors) {
    Map<LocalDate, Long> visitCounts = new TreeMap<>();
    Map<LocalDate, Long> entranceCounts = new TreeMap<>();
    for (LocalDate d = period.from(); !d.isAfter(period.to()); d = d.plusDays(1)) {
      visitCounts.put(d, 0L);
      entranceCounts.put(d, null);
    }
    for (Visit visit : visits) {
      visitCounts.merge(visit.getVisitDate(), 1L, Long::sum);
    }
    Set<LocalDate> daysWithSensors = new LinkedHashSet<>();
    for (SensorReading reading : attributedSensors) {
      LocalDate day = moscowStartDay(reading);
      if (!period.containsVisitDate(day)) {
        continue;
      }
      daysWithSensors.add(day);
      Long current = entranceCounts.get(day);
      entranceCounts.put(day, (current == null ? 0L : current) + reading.getEntrances());
    }
    for (LocalDate d : entranceCounts.keySet()) {
      if (!daysWithSensors.contains(d)) {
        entranceCounts.put(d, null);
      } else if (entranceCounts.get(d) == null) {
        entranceCounts.put(d, 0L);
      }
    }
    List<DailySeriesPoint> points = new ArrayList<>();
    for (LocalDate d = period.from(); !d.isAfter(period.to()); d = d.plusDays(1)) {
      points.add(new DailySeriesPoint(d.toString(), visitCounts.get(d), entranceCounts.get(d)));
    }
    return points;
  }

  private List<PopularEventMetric> buildPopularEvents(List<Activity> activities) {
    Map<String, long[]> counts = new LinkedHashMap<>();
    Map<String, Boolean> favoriteState = new LinkedHashMap<>();
    for (Activity activity : activities) {
      if (activity.getTargetId() == null) {
        continue;
      }
      ActivityType type = activity.getType();
      if (type == ActivityType.EVENT_FAVORITED || type == ActivityType.EVENT_UNFAVORITED) {
        String key = activity.getVisitorId() + "|" + activity.getTargetId();
        favoriteState.put(key, type == ActivityType.EVENT_FAVORITED);
        continue;
      }
      if (type != ActivityType.EVENT_VIEWED
          && type != ActivityType.EVENT_REGISTERED
          && type != ActivityType.EVENT_PURCHASE_INTENT
          && type != ActivityType.EVENT_ATTENDED) {
        continue;
      }
      long[] c = counts.computeIfAbsent(activity.getTargetId(), id -> new long[5]);
      switch (type) {
        case EVENT_VIEWED -> c[0]++;
        case EVENT_REGISTERED -> c[2]++;
        case EVENT_PURCHASE_INTENT -> c[3]++;
        case EVENT_ATTENDED -> c[4]++;
        default -> {}
      }
    }
    for (Map.Entry<String, Boolean> entry : favoriteState.entrySet()) {
      if (!Boolean.TRUE.equals(entry.getValue())) {
        continue;
      }
      String eventId = entry.getKey().substring(entry.getKey().indexOf('|') + 1);
      long[] c = counts.computeIfAbsent(eventId, id -> new long[5]);
      c[1]++;
    }
    Map<String, CulturalEvent> events =
        eventRepository.findAll().stream()
            .collect(Collectors.toMap(CulturalEvent::getId, e -> e, (a, b) -> a));
    return counts.entrySet().stream()
        .sorted(
            (a, b) -> {
              long sa =
                  a.getValue()[0]
                      + 2L * a.getValue()[1]
                      + 3L * a.getValue()[2]
                      + 3L * a.getValue()[3]
                      + 5L * a.getValue()[4];
              long sb =
                  b.getValue()[0]
                      + 2L * b.getValue()[1]
                      + 3L * b.getValue()[2]
                      + 3L * b.getValue()[3]
                      + 5L * b.getValue()[4];
              int cmp = Long.compare(sb, sa);
              return cmp != 0 ? cmp : a.getKey().compareTo(b.getKey());
            })
        .limit(10)
        .map(
            e -> {
              CulturalEvent event = events.get(e.getKey());
              long[] c = e.getValue();
              return new PopularEventMetric(
                  e.getKey(),
                  event != null ? event.getTitle() : e.getKey(),
                  c[0],
                  c[1],
                  c[2],
                  c[3],
                  c[4],
                  "Interest/interactions — ATTENDED is ticket-validated; not zone load.");
            })
        .toList();
  }

  private DataQuality buildQuality(
      AnalyticsPeriod period,
      List<SensorReading> sensors,
      List<TicketRecord> tickets,
      List<Visit> realVisits,
      List<Visit> demoSimulated,
      GoalMetrics goals,
      Optional<ResearchCalibration> calibration,
      CounterMetrics counter,
      int intervalsAttributedOutsidePeriod) {
    Set<String> sources = new LinkedHashSet<>();
    sources.addAll(sensorReadingRepository.findDistinctSources());
    sources.addAll(ticketRecordRepository.findDistinctSources());
    sources.add("digital-visits");
    Instant lastSensor = sensorReadingRepository.findLatestIntervalEnd();
    Instant lastTicket = ticketRecordRepository.findLatestOccurredAt();

    int daysInPeriod = (int) period.from().until(period.to()).getDays() + 1;
    Set<LocalDate> covered = new LinkedHashSet<>();
    for (SensorReading reading : sensors) {
      LocalDate day = moscowStartDay(reading);
      if (period.containsVisitDate(day)) {
        covered.add(day);
      }
    }
    String coverageQuality =
        covered.isEmpty() ? "NONE" : (covered.size() >= daysInPeriod ? "FULL" : "PARTIAL");

    List<String> demoAssumptions = new ArrayList<>();
    if (properties.getAnalytics().isDemoGoals()) {
      demoAssumptions.add("Goal vocabulary ART/LEISURE/WORK/SOCIAL/EVENT/OTHER is temporary DEMO.");
    }
    if (counter.demoCorrection()) {
      demoAssumptions.add("Counter undercount correction marked DEMO (emulator calibration).");
    }
    if (calibration.map(ResearchCalibration::emulator).orElse(true)) {
      demoAssumptions.add("Research calibration path is an emulator, not a live survey feed.");
    }
    demoAssumptions.add("Demo geofence center/radius until approved site survey.");
    if (!demoSimulated.isEmpty()) {
      demoAssumptions.add(
          "Stage 11.1 DEMO_SIMULATED visits ("
              + demoSimulated.size()
              + ") are jury simulations — labeled separately; excluded from real operational KPIs.");
    }

    List<String> caveats = new ArrayList<>();
    caveats.add("Raw counter entrances ≠ unique people.");
    caveats.add("Do not sum counters + tickets + digital visits.");
    caveats.add("Public /api/canvas stays separate; no visitor-level data publicly.");
    caveats.add(ATTRIBUTION_RULE);
    if (counter.intervalOverlapDetected()) {
      caveats.add("Sensor interval overlap detected within a source.");
    }
    if (counter.multiSourceUnmerged()) {
      caveats.add(
          "Multiple counter sources without linkage — sums are labeled, not a merged unique-entrance estimate.");
    }
    if (intervalsAttributedOutsidePeriod > 0) {
      caveats.add(
          intervalsAttributedOutsidePeriod
              + " overlapping interval(s) attributed to start day outside this period (excluded).");
    }
    if ("PARTIAL".equals(coverageQuality)) {
      caveats.add(
          "Partial sensor coverage ("
              + covered.size()
              + "/"
              + daysInPeriod
              + ") — digital reach vs physical marked PRELIMINARY; missing days ≠ zero visitors.");
    }
    long weak =
        realVisits.stream()
            .filter(
                v ->
                    v.getEvidence() == VisitEvidence.SELF_REPORTED
                        || v.getEvidence() == VisitEvidence.PROBABLE_PRESENCE)
            .count();
    if (weak > 0) {
      caveats.add("Includes " + weak + " weak self-report/geo observed visits.");
    }
    if (!demoSimulated.isEmpty()) {
      caveats.add(
          "DEMO_SIMULATED count="
              + demoSimulated.size()
              + " (simulation only; not PROBABLE_PRESENCE / not physical).");
    }
    if (tickets.isEmpty()) {
      caveats.add("No ticket rows in period.");
    }
    if (realVisits.size() > 0 && realVisits.size() < 5) {
      caveats.add("Small digital sample (n=" + realVisits.size() + ") — limit causal claims.");
    }

    return new DataQuality(
        List.copyOf(sources),
        lastSensor == null ? null : lastSensor.toString(),
        lastTicket == null ? null : lastTicket.toString(),
        covered.size(),
        daysInPeriod,
        goals.knownGoals(),
        goals.unknownGoals(),
        demoAssumptions,
        caveats,
        coverageQuality,
        ATTRIBUTION_RULE);
  }

  private List<InsightTemplate> buildInsights(
      DigitalVisitMetrics digital,
      CounterMetrics counter,
      GoalMetrics goals,
      DigitalCoverage coverage,
      UniquePhysicalVisitors uniquePhysical,
      DataQuality quality) {
    List<InsightTemplate> list = new ArrayList<>();
    boolean smallSample = digital.observedVisits() > 0 && digital.observedVisits() < 5;

    list.add(
        new InsightTemplate(
            "observed-vs-counter",
            "Посещаемость и цифровой охват",
            String.format(
                Locale.ROOT,
                "За период зафиксировано %d наблюдаемых цифровых визитов и %d уникальных профилей; сырые входы счётчика — %s.",
                digital.observedVisits(),
                digital.uniqueObservedProfiles(),
                counter.rawEntrances() == null ? "нет данных" : counter.rawEntrances().toString()),
            String.format(
                Locale.ROOT,
                "observedVisits=%d; uniqueObservedProfiles=%d; rawEntrances=%s; demoSimulatedVisits=%d (исключены из operational KPI).",
                digital.observedVisits(),
                digital.uniqueObservedProfiles(),
                counter.rawEntrances() == null ? "null" : counter.rawEntrances().toString(),
                digital.demoSimulatedVisits()),
            "Цифровые визиты ≠ физический поток; не суммировать со счётчиком и билетами. "
                + (smallSample ? "Малая выборка — без заявлений о росте без сопоставимого прошлого периода. " : "")
                + ATTRIBUTION_RULE,
            "Сверить покрытие счётчиком и при необходимости импортировать недостающие интервалы; не смешивать DEMO_SIMULATED с operational KPI.",
            digital.observedVisits() == 0
                ? null
                : "Проверить, растёт ли доля TICKET_VALIDATED среди наблюдаемых визитов при том же периоде покрытия счётчиком."));

    long leisure = goals.distributionAmongObservedVisits().getOrDefault("LEISURE", 0L);
    String leisureBasis =
        goals.shareDenominatorObservedVisits() == 0
            ? "denominator=0 (нет наблюдаемых визитов)"
            : String.format(
                Locale.ROOT,
                "LEISURE=%d / observedVisits=%d → leisureShare=%.1f%% (цифровая выборка)",
                leisure,
                goals.shareDenominatorObservedVisits(),
                goals.leisureShareAmongObserved() == null
                    ? 0.0
                    : 100.0 * goals.leisureShareAmongObserved());
    list.add(
        new InsightTemplate(
            "leisure-share",
            "Доля досуговых визитов (цифровая выборка)",
            goals.shareDenominatorObservedVisits() == 0
                ? "Нет наблюдаемых визитов — доля LEISURE недоступна."
                : String.format(
                    Locale.ROOT,
                    "Среди наблюдаемых цифровых визитов LEISURE=%d (%.1f%%).",
                    leisure,
                    100.0 * goals.leisureShareAmongObserved()),
            leisureBasis,
            "Это доля в цифровой выборке observedVisits, не доля всей физической аудитории. "
                + (goals.demoVocabulary() ? "Словарь целей — временный DEMO. " : "")
                + (smallSample ? "Малая выборка ограничивает выводы." : ""),
            "Отслеживать leisureShareAmongObserved отдельно от физ. потока; не экстраполировать на всех посетителей без модели.",
            goals.shareDenominatorObservedVisits() < 5
                ? null
                : "Сравнить leisureShare с прошлым сопоставимым периодом при том же покрытии счётчиком — без заявки о росте, если прошлого периода нет."));

    String unknownBasis =
        goals.shareDenominatorObservedVisits() == 0
            ? "denominator=0"
            : String.format(
                Locale.ROOT,
                "UNKNOWN=%d / observedVisits=%d → unknownShare=%.1f%%",
                goals.unknownGoals(),
                goals.shareDenominatorObservedVisits(),
                goals.unknownShareAmongObserved() == null
                    ? 0.0
                    : 100.0 * goals.unknownShareAmongObserved());
    list.add(
        new InsightTemplate(
            "goals-unknown",
            "Цели визита и UNKNOWN",
            String.format(
                Locale.ROOT,
                "Known=%d, UNKNOWN=%d среди observedVisits=%d.",
                goals.knownGoals(),
                goals.unknownGoals(),
                goals.shareDenominatorObservedVisits()),
            unknownBasis,
            goals.demoVocabulary()
                ? "Словарь целей — временный DEMO; пустая цель остаётся UNKNOWN."
                : "Пустая цель остаётся UNKNOWN; не смешивать с онлайн-намерениями.",
            "Мягко предложить подтверждение цели при чек-ине; не приписывать JTBD без данных.",
            goals.unknownGoals() > 0
                ? "Снизится ли доля UNKNOWN после явного confirmPurpose на чек-ине?"
                : null));

    String coverageBasis =
        coverage.ratio() == null
            ? "ratio=null; periodCoverageQuality="
                + coverage.periodCoverageQuality()
                + "; comparableObservedVisits="
                + coverage.comparableObservedVisits()
                + "; comparableEstimatedFlow="
                + coverage.comparableEstimatedFlow()
            : String.format(
                Locale.ROOT,
                "ratio=%.3f; status=%s; periodCoverageQuality=%s; numerator=%s; denominator≈%s",
                coverage.ratio(),
                coverage.status(),
                coverage.periodCoverageQuality(),
                String.valueOf(coverage.comparableObservedVisits()),
                coverage.comparableEstimatedFlow() == null
                    ? "null"
                    : String.format(Locale.ROOT, "%.1f", coverage.comparableEstimatedFlow()));
    list.add(
        new InsightTemplate(
            "coverage-physical",
            "Цифровой охват и уникальные физические",
            "Цифровой охват: "
                + (coverage.ratio() == null
                    ? "недоступен"
                    : String.format(Locale.ROOT, "%.1f%% (%s)", 100.0 * coverage.ratio(), coverage.status()))
                + ". Уникальные физические: "
                + uniquePhysical.status()
                + (uniquePhysical.estimate() == null
                    ? ""
                    : String.format(Locale.ROOT, " (оценка ≈ %.1f)", uniquePhysical.estimate()))
                + ". Качество покрытия периода: "
                + quality.periodCoverageQuality()
                + " ("
                + quality.daysWithCounterCoverage()
                + "/"
                + quality.daysInPeriod()
                + ").",
            coverageBasis
                + "; uniquePhysical.status="
                + uniquePhysical.status()
                + "; estimate="
                + uniquePhysical.estimate(),
            "Без обоснованной частоты визитов уникальные физические недоступны; cookies не подставляются. "
                + "Частичное покрытие счётчиком → PRELIMINARY. "
                + (counter.multiSourceUnmerged()
                    ? "Несколько источников без связки — нет фейковой merged-оценки. "
                    : ""),
            "Дождаться полного покрытия дней периода или явно помечать предварительные цифры; не сравнивать полный цифровой период с частичным счётчиком без оговорки.",
            coverage.ratio() == null
                ? null
                : "Улучшится ли coverage на днях с FULL counter attribution после импорта пропусков?"));

    if (digital.demoSimulatedVisits() > 0) {
      list.add(
          new InsightTemplate(
              "demo-simulated",
              "DEMO_SIMULATED (Stage 11.1)",
              "Зафиксировано "
                  + digital.demoSimulatedVisits()
                  + " демо-симуляций визита — отдельный контур DEMO, не физ. присутствие.",
              "demoSimulatedVisits="
                  + digital.demoSimulatedVisits()
                  + "; excluded from observedVisits operational KPI="
                  + digital.observedVisits(),
              "DEMO_SIMULATED не повышает confidence реального присутствия и не смешивается с operational KPI.",
              "Показывать демо-аналитику отдельно; произносить DEMO вслух на защите.",
              null));
    }
    return list;
  }
}
