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
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.CounterMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DailySeriesPoint;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DataQuality;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DigitalCoverage;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DigitalVisitMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.DwellMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.GoalMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InsightTemplate;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.InterestMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.PopularEventMetric;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.SegmentMetric;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.TicketEventMetrics;
import ru.ges2.portrait.dto.analytics.AnalyticsMetricsResponse.UniquePhysicalVisitors;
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

  private final VisitRepository visitRepository;
  private final SensorReadingRepository sensorReadingRepository;
  private final TicketRecordRepository ticketRecordRepository;
  private final ActivityRepository activityRepository;
  private final CulturalEventRepository eventRepository;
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
      SegmentAnalyticsService segmentAnalyticsService,
      ResearchCalibrationService researchCalibrationService,
      Ges2Properties properties,
      Clock clock) {
    this.visitRepository = visitRepository;
    this.sensorReadingRepository = sensorReadingRepository;
    this.ticketRecordRepository = ticketRecordRepository;
    this.activityRepository = activityRepository;
    this.eventRepository = eventRepository;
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
    List<SensorReading> sensors =
        sensorReadingRepository.findOverlappingPeriod(period.startInclusive(), period.endExclusive());
    List<TicketRecord> tickets =
        ticketRecordRepository.findInPeriod(period.startInclusive(), period.endExclusive());
    List<Activity> activities =
        activityRepository.findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
            period.startInclusive(), period.endExclusive());

    List<Visit> realVisits = realPresenceVisits(visits);
    List<Visit> demoSimulated = demoSimulatedVisits(visits);

    CounterMetrics counter = buildCounter(sensors, calibration);
    DigitalVisitMetrics digital = buildDigital(realVisits, demoSimulated, period);
    UniquePhysicalVisitors uniquePhysical = buildUniquePhysical(counter, calibration);
    DigitalCoverage coverage = buildCoverage(digital.observedVisits(), counter, realVisits);
    GoalMetrics goals = buildGoals(realVisits, counter);
    List<TicketEventMetrics> ticketMetrics = buildTickets(tickets);
    InterestMetrics interest = buildInterest(activities);
    DwellMetrics dwell = buildDwell(realVisits);
    List<DailySeriesPoint> series = buildSeries(period, realVisits, sensors);
    List<PopularEventMetric> popular = buildPopularEvents(activities);
    DataQuality quality =
        buildQuality(period, sensors, tickets, realVisits, demoSimulated, goals, calibration, counter);
    List<InsightTemplate> insights = buildInsights(digital, counter, goals, coverage, uniquePhysical);
    List<SegmentMetric> segments =
        includeSegments ? segmentAnalyticsService.build(period, realVisits) : List.of();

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
        segments);
  }

  private CounterMetrics buildCounter(
      List<SensorReading> sensors, Optional<ResearchCalibration> calibration) {
    if (sensors.isEmpty()) {
      return new CounterMetrics(
          null,
          calibration.map(ResearchCalibration::missedEntryShareP).orElse(null),
          null,
          null,
          null,
          false,
          false,
          "No counter intervals in period — raw entrances unavailable (null, not 0).",
          false);
    }
    long raw = 0;
    boolean overlap = false;
    Map<String, List<SensorReading>> bySource =
        sensors.stream().collect(Collectors.groupingBy(SensorReading::getSource, LinkedHashMap::new, Collectors.toList()));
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

    boolean emulator = calibration.map(ResearchCalibration::emulator).orElse(true);
    Double p = calibration.map(ResearchCalibration::missedEntryShareP).orElse(null);
    Double pMin = calibration.map(ResearchCalibration::missedEntrySharePMin).orElse(null);
    Double pMax = calibration.map(ResearchCalibration::missedEntrySharePMax).orElse(null);
    String nature = calibration.map(ResearchCalibration::errorNature).orElse(null);

    // Without real (non-emulator) calibration keep raw separate; demo may still show marked correction.
    boolean demoMarked = emulator || calibration.isEmpty();
    var result = CounterCorrectionMath.compute(raw, p, pMin, pMax, nature, demoMarked);
    String note = result.note();
    if (overlap) {
      note =
          note
              + " Interval overlap detected within a source — sum is of imported interval keys; treat with caution.";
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
        overlap);
  }

  private static List<Visit> realPresenceVisits(List<Visit> visits) {
    return visits.stream().filter(v -> v.getEvidence() != VisitEvidence.DEMO_SIMULATED).toList();
  }

  private static List<Visit> demoSimulatedVisits(List<Visit> visits) {
    return visits.stream().filter(v -> v.getEvidence() == VisitEvidence.DEMO_SIMULATED).toList();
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
    // Repeat share from real visits only — DEMO_SIMULATED must not inflate operational KPIs.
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
            + "demoSimulatedVisits are jury simulations — not real physical presence. "
            + "SELF_REPORTED/PROBABLE_PRESENCE are weaker than TICKET_VALIDATED. "
            + "DEMO_SIMULATED never raises real-presence confidence.");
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

  private DigitalCoverage buildCoverage(long observedVisits, CounterMetrics counter, List<Visit> visits) {
    Double estimated =
        counter.correctedEstimate() != null
            ? counter.correctedEstimate()
            : (counter.rawEntrances() == null ? null : counter.rawEntrances().doubleValue());
    if (estimated == null) {
      return new DigitalCoverage(
          null,
          "UNAVAILABLE",
          false,
          "Denominator unavailable — coverage is null, not 0%. Requires suitable counter coverage for the same period.");
    }
    if (estimated <= 0) {
      return new DigitalCoverage(
          null,
          "UNAVAILABLE",
          false,
          "Non-positive estimated visits — coverage unavailable (null, not 0%).");
    }
    // Proxy: one observed digital visit per profile per Moscow day vs estimated entrances.
    double ratio = observedVisits / estimated;
    boolean anomaly = ratio > 1.0;
    long weak =
        visits.stream()
            .filter(
                v ->
                    v.getEvidence() == VisitEvidence.SELF_REPORTED
                        || v.getEvidence() == VisitEvidence.PROBABLE_PRESENCE)
            .count();
    String note =
        "Comparable only with suitable counter coverage for the same period. One-day/profile rule is a proxy. Weak self-report/geo evidence count="
            + weak
            + ". Incomparability is not hidden."
            + (anomaly ? " Coverage >100% marked as anomaly (not clamped)." : "");
    return new DigitalCoverage(ratio, anomaly ? "ANOMALY" : "OK", anomaly, note);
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
    Double share = null;
    Double estimated =
        counter.correctedEstimate() != null
            ? counter.correctedEstimate()
            : (counter.rawEntrances() == null ? null : counter.rawEntrances().doubleValue());
    if (estimated != null && estimated > 0 && !visits.isEmpty()) {
      share = known / estimated;
    }
    boolean demo = properties.getAnalytics().isDemoGoals();
    return new GoalMetrics(
        dist,
        known,
        unknown,
        share,
        demo,
        "Only visit-linked primary goals; empty purpose → UNKNOWN. Online intents (PURPOSE_SELECTED without visit bind) are not mixed in. "
            + (demo
                ? "Goal vocabulary (ART/LEISURE/…) is temporary DEMO until case-owner data."
                : "Goal vocabulary from case-owner config.")
            + " Family composition ≠ goal. shareOfEstimatedFlow is recorded known goals vs estimated total flow when comparable.");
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
      AnalyticsPeriod period, List<Visit> visits, List<SensorReading> sensors) {
    Map<LocalDate, Long> visitCounts = new TreeMap<>();
    Map<LocalDate, Long> entranceCounts = new TreeMap<>();
    for (LocalDate d = period.from(); !d.isAfter(period.to()); d = d.plusDays(1)) {
      visitCounts.put(d, 0L);
      entranceCounts.put(d, null);
    }
    for (Visit visit : visits) {
      visitCounts.merge(visit.getVisitDate(), 1L, Long::sum);
    }
    for (SensorReading reading : sensors) {
      LocalDate startDay = reading.getIntervalStart().atZone(AnalyticsPeriod.MOSCOW).toLocalDate();
      LocalDate endDay =
          reading.getIntervalEnd().minusNanos(1).atZone(AnalyticsPeriod.MOSCOW).toLocalDate();
      if (endDay.isBefore(startDay)) {
        endDay = startDay;
      }
      // Attribute entrances to the Moscow day of interval start (non-overlapping agreed intervals).
      LocalDate day = startDay;
      if (period.containsVisitDate(day)) {
        Long current = entranceCounts.get(day);
        entranceCounts.put(day, (current == null ? 0L : current) + reading.getEntrances());
      } else if (period.containsVisitDate(endDay)) {
        Long current = entranceCounts.get(endDay);
        entranceCounts.put(endDay, (current == null ? 0L : current) + reading.getEntrances());
      }
    }
    // Mark days with no sensor rows as null entrances (not 0).
    Set<LocalDate> daysWithSensors = new LinkedHashSet<>();
    for (SensorReading reading : sensors) {
      LocalDate day = reading.getIntervalStart().atZone(AnalyticsPeriod.MOSCOW).toLocalDate();
      if (period.containsVisitDate(day)) {
        daysWithSensors.add(day);
      }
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
    // Favorites: current-state membership per visitor+event within the period sample.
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
              // VIEW 1 < FAVORITE 2 < REGISTER/PURCHASE 3 < ATTENDED 5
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
      CounterMetrics counter) {
    Set<String> sources = new LinkedHashSet<>();
    sources.addAll(sensorReadingRepository.findDistinctSources());
    sources.addAll(ticketRecordRepository.findDistinctSources());
    sources.add("digital-visits");
    Instant lastSensor = sensorReadingRepository.findLatestIntervalEnd();
    Instant lastTicket = ticketRecordRepository.findLatestOccurredAt();

    int daysInPeriod = (int) period.from().until(period.to()).getDays() + 1;
    Set<LocalDate> covered = new LinkedHashSet<>();
    for (SensorReading reading : sensors) {
      LocalDate day = reading.getIntervalStart().atZone(AnalyticsPeriod.MOSCOW).toLocalDate();
      if (period.containsVisitDate(day)) {
        covered.add(day);
      }
    }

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
          "DEMO_SIMULATED visits ("
              + demoSimulated.size()
              + ") are jury simulations — excluded from real operational KPIs / presence confidence.");
    }

    List<String> caveats = new ArrayList<>();
    caveats.add("Raw counter entrances ≠ unique people.");
    caveats.add("Do not sum counters + tickets + digital visits.");
    caveats.add("Public /api/canvas stays separate; no visitor-level data publicly.");
    if (counter.intervalOverlapDetected()) {
      caveats.add("Sensor interval overlap detected within a source.");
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

    return new DataQuality(
        List.copyOf(sources),
        lastSensor == null ? null : lastSensor.toString(),
        lastTicket == null ? null : lastTicket.toString(),
        covered.size(),
        daysInPeriod,
        goals.knownGoals(),
        goals.unknownGoals(),
        demoAssumptions,
        caveats);
  }

  private List<InsightTemplate> buildInsights(
      DigitalVisitMetrics digital,
      CounterMetrics counter,
      GoalMetrics goals,
      DigitalCoverage coverage,
      UniquePhysicalVisitors uniquePhysical) {
    List<InsightTemplate> list = new ArrayList<>();
    list.add(
        new InsightTemplate(
            "observed-vs-counter",
            "Наблюдаемые визиты и счётчик",
            String.format(
                Locale.ROOT,
                "За период зафиксировано %d наблюдаемых цифровых визитов (%d уникальных профилей). Сырые входы счётчика: %s.",
                digital.observedVisits(),
                digital.uniqueObservedProfiles(),
                counter.rawEntrances() == null ? "нет данных" : counter.rawEntrances().toString()),
            "Цифровые визиты ≠ физический поток; не суммировать со счётчиком и билетами."));
    String unknownShare =
        digital.observedVisits() == 0
            ? "нет визитов"
            : String.format(
                Locale.ROOT,
                "%.0f%% UNKNOWN",
                100.0 * goals.unknownGoals() / digital.observedVisits());
    list.add(
        new InsightTemplate(
            "goals-unknown",
            "Цели визита",
            "Среди наблюдаемых визитов: known="
                + goals.knownGoals()
                + ", UNKNOWN="
                + goals.unknownGoals()
                + " ("
                + unknownShare
                + ").",
            goals.demoVocabulary()
                ? "Словарь целей — временный DEMO; пустая цель остаётся UNKNOWN."
                : "Пустая цель остаётся UNKNOWN; не смешивать с онлайн-намерениями."));
    String coverageText =
        coverage.ratio() == null
            ? "покрытие недоступно (нет знаменателя)"
            : String.format(Locale.ROOT, "отношение ≈ %.2f%s", coverage.ratio(), coverage.anomalyOver100() ? " (>100%, аномалия)" : "");
    list.add(
        new InsightTemplate(
            "coverage-physical",
            "Покрытие и уникальные посетители",
            "Цифровое покрытие: "
                + coverageText
                + ". Уникальные физические: "
                + uniquePhysical.status()
                + (uniquePhysical.estimate() == null
                    ? ""
                    : String.format(Locale.ROOT, " (оценка ≈ %.1f)", uniquePhysical.estimate()))
                + ".",
            "Без обоснованной частоты визитов уникальные физические недоступны; cookies не подставляются."));
    return list;
  }
}
