package ru.ges2.portrait.service;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.ActivitySource;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.TicketStatus;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.AppMeta;
import ru.ges2.portrait.entity.Consent;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.entity.SensorReading;
import ru.ges2.portrait.entity.TicketRecord;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.AppMetaRepository;
import ru.ges2.portrait.repository.ConsentRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.TicketRecordRepository;
import ru.ges2.portrait.repository.VisitRepository;
import ru.ges2.portrait.repository.VisitorRepository;

/**
 * Seeds a labeled ARTIFICIAL multi-day contest scenario: observed profiles with different goals
 * (incl. UNKNOWN), repeats, voluntary {@code @example.invalid} contacts, coherent sensor/ticket
 * periods. Idempotent via {@code app_meta}; local force-reseed only (no public HTTP reset).
 *
 * <p>Not real GES-2 visitors, programme, or contacts.
 */
@Component
@Order(200)
public class ArtificialScenarioSeeder implements ApplicationRunner {

  public static final String META_KEY = "demo-scenario-version";
  public static final String META_VERSION = "stage8-v1";
  public static final String SENSOR_SOURCE = "demo-scenario-counter";
  public static final String TICKET_SOURCE = "demo-scenario-tickets";
  static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  private static final Logger log = LoggerFactory.getLogger(ArtificialScenarioSeeder.class);
  private static final DateTimeFormatter DAY_KEY = DateTimeFormatter.BASIC_ISO_DATE;

  private final Ges2Properties properties;
  private final Clock clock;
  private final AppMetaRepository appMetaRepository;
  private final VisitorRepository visitorRepository;
  private final ConsentRepository consentRepository;
  private final ActivityRepository activityRepository;
  private final VisitRepository visitRepository;
  private final SensorReadingRepository sensorReadingRepository;
  private final TicketRecordRepository ticketRecordRepository;
  private final CulturalEventRepository eventRepository;

  public ArtificialScenarioSeeder(
      Ges2Properties properties,
      Clock clock,
      AppMetaRepository appMetaRepository,
      VisitorRepository visitorRepository,
      ConsentRepository consentRepository,
      ActivityRepository activityRepository,
      VisitRepository visitRepository,
      SensorReadingRepository sensorReadingRepository,
      TicketRecordRepository ticketRecordRepository,
      CulturalEventRepository eventRepository) {
    this.properties = properties;
    this.clock = clock;
    this.appMetaRepository = appMetaRepository;
    this.visitorRepository = visitorRepository;
    this.consentRepository = consentRepository;
    this.activityRepository = activityRepository;
    this.visitRepository = visitRepository;
    this.sensorReadingRepository = sensorReadingRepository;
    this.ticketRecordRepository = ticketRecordRepository;
    this.eventRepository = eventRepository;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (!properties.getSeed().isScenarioEnabled()) {
      return;
    }
    Optional<AppMeta> existing = appMetaRepository.findById(META_KEY);
    boolean force = properties.getSeed().isForceReseed();
    if (!force && existing.isPresent() && META_VERSION.equals(existing.get().getMetaValue())) {
      log.info("ARTIFICIAL scenario already seeded ({}); skip", META_VERSION);
      return;
    }
    if (force || (existing.isPresent() && !META_VERSION.equals(existing.get().getMetaValue()))) {
      purgeScenario();
    }
    int days = properties.getSeed().effectiveScenarioDays();
    seedScenario(days);
    appMetaRepository.save(new AppMeta(META_KEY, META_VERSION));
    log.info(
        "Seeded ARTIFICIAL scenario {} ({} Moscow days, {} demo profiles). Not real venue data.",
        META_VERSION,
        days,
        DemoProfile.values().length);
  }

  private void purgeScenario() {
    for (DemoProfile profile : DemoProfile.values()) {
      UUID id = profile.visitorId();
      activityRepository.deleteByVisitorId(id);
      consentRepository.deleteByVisitorId(id);
      visitRepository.deleteByVisitorId(id);
      visitorRepository.findById(id).ifPresent(visitorRepository::delete);
    }
    sensorReadingRepository.deleteBySource(SENSOR_SOURCE);
    ticketRecordRepository.deleteBySource(TICKET_SOURCE);
    log.info("Purged previous ARTIFICIAL scenario rows (force/version change)");
  }

  private void seedScenario(int days) {
    LocalDate today = LocalDate.now(clock.withZone(MOSCOW));
    LocalDate from = today.minusDays(days - 1L);
    List<CulturalEvent> events = eventRepository.findAll();
    String primaryEventId =
        events.stream()
            .map(CulturalEvent::getId)
            .filter(id -> id.startsWith("demo-"))
            .findFirst()
            .orElse("demo-exh-light-grid");
    String secondaryEventId =
        events.stream()
            .map(CulturalEvent::getId)
            .filter(id -> id.startsWith("demo-") && !id.equals(primaryEventId))
            .findFirst()
            .orElse(primaryEventId);

    for (DemoProfile profile : DemoProfile.values()) {
      Instant created = from.atTime(10, 0).atZone(MOSCOW).toInstant();
      Visitor visitor = new Visitor(profile.visitorId(), created, profile.email());
      visitorRepository.save(visitor);
      grant(profile.visitorId(), ConsentType.PERSONALIZATION, created);
      if (profile.geolocation()) {
        grant(profile.visitorId(), ConsentType.GEOLOCATION, created);
      }
      if (profile.marketing()) {
        grant(profile.visitorId(), ConsentType.MARKETING, created);
      }
    }

    List<SensorReading> sensors = new ArrayList<>();
    List<TicketRecord> tickets = new ArrayList<>();
    List<Visit> visits = new ArrayList<>();
    List<Activity> activities = new ArrayList<>();

    for (int i = 0; i < days; i++) {
      LocalDate day = from.plusDays(i);
      String dayKey = day.format(DAY_KEY);
      int weekdayBoost = day.getDayOfWeek().getValue() >= 6 ? 25 : 0;
      Instant morningStart = day.atTime(6, 0).atZone(MOSCOW).toInstant();
      Instant morningEnd = day.atTime(12, 0).atZone(MOSCOW).toInstant();
      Instant afternoonStart = morningEnd;
      Instant afternoonEnd = day.atTime(18, 0).atZone(MOSCOW).toInstant();
      int morningIn = 35 + (i % 7) * 3 + weekdayBoost;
      int afternoonIn = 48 + (i % 5) * 4 + weekdayBoost;
      sensors.add(
          new SensorReading(
              uuid("sensor", dayKey + "-am"),
              SENSOR_SOURCE,
              "scen-" + dayKey + "-am",
              morningStart,
              morningEnd,
              morningIn,
              morningIn / 3));
      sensors.add(
          new SensorReading(
              uuid("sensor", dayKey + "-pm"),
              SENSOR_SOURCE,
              "scen-" + dayKey + "-pm",
              afternoonStart,
              afternoonEnd,
              afternoonIn,
              afternoonIn - 5));

      // Sparse ticket funnel on every other day (not summed with counters).
      if (i % 2 == 0) {
        Instant tReg = day.atTime(9, 15).atZone(MOSCOW).toInstant();
        tickets.add(
            new TicketRecord(
                uuid("ticket", dayKey + "-reg"),
                TICKET_SOURCE,
                "DEMO-SCEN-REG-" + dayKey,
                primaryEventId,
                TicketStatus.REGISTERED,
                tReg,
                null));
        tickets.add(
            new TicketRecord(
                uuid("ticket", dayKey + "-pur"),
                TICKET_SOURCE,
                "DEMO-SCEN-PUR-" + dayKey,
                primaryEventId,
                TicketStatus.PURCHASED,
                day.atTime(10, 0).atZone(MOSCOW).toInstant(),
                null));
      }
    }

    // Profile visit + activity patterns (deterministic).
    seedArtLover(from, today, primaryEventId, visits, activities, tickets);
    seedLeisureRepeat(from, today, secondaryEventId, visits, activities);
    seedWorkday(from, today, visits, activities);
    seedSocial(from, today, visits, activities);
    seedEventGoer(from, today, primaryEventId, visits, activities, tickets);
    seedUnknownGoal(from, today, visits, activities);
    seedAnonymousDigital(from, today, secondaryEventId, activities);
    seedCrmContact(from, today, visits, activities);

    sensorReadingRepository.saveAll(sensors);
    ticketRecordRepository.saveAll(tickets);
    visitRepository.saveAll(visits);
    activityRepository.saveAll(activities);
  }

  private void seedArtLover(
      LocalDate from,
      LocalDate today,
      String eventId,
      List<Visit> visits,
      List<Activity> activities,
      List<TicketRecord> tickets) {
    DemoProfile p = DemoProfile.ART_LOVER;
    for (LocalDate day = from; !day.isAfter(today); day = day.plusDays(1)) {
      if (day.getDayOfWeek().getValue() % 2 == 0) {
        Visit visit = visit(p, day, LocalTime.of(11, 30), VisitEvidence.SELF_REPORTED, "ART");
        visits.add(visit);
        activities.add(
            activity(
                p,
                ActivityType.EVENT_VIEWED,
                eventId,
                day.atTime(11, 20).atZone(MOSCOW).toInstant(),
                Map.of("demo", true)));
        activities.add(
            activity(
                p,
                ActivityType.EVENT_FAVORITED,
                eventId,
                day.atTime(11, 25).atZone(MOSCOW).toInstant(),
                Map.of()));
      }
    }
    // One ticket-validated attendance linked to this profile.
    LocalDate ticketDay = today.minusDays(2);
    tickets.add(
        new TicketRecord(
            uuid("ticket", "art-val"),
            TICKET_SOURCE,
            "DEMO-SCEN-VAL-ART",
            eventId,
            TicketStatus.VALIDATED,
            ticketDay.atTime(12, 0).atZone(MOSCOW).toInstant(),
            p.visitorId()));
    Visit ticketVisit =
        visit(p, ticketDay, LocalTime.of(12, 0), VisitEvidence.TICKET_VALIDATED, "ART");
    // Replace same-day self-report if present.
    visits.removeIf(
        v -> v.getVisitorId().equals(p.visitorId()) && v.getVisitDate().equals(ticketDay));
    visits.add(ticketVisit);
    activities.add(
        activity(
            p,
            ActivityType.EVENT_ATTENDED,
            eventId,
            ticketDay.atTime(12, 0).atZone(MOSCOW).toInstant(),
            Map.of("source", "demo-scenario")));
  }

  private void seedLeisureRepeat(
      LocalDate from, LocalDate today, String eventId, List<Visit> visits, List<Activity> activities) {
    DemoProfile p = DemoProfile.LEISURE_REPEAT;
    int count = 0;
    for (LocalDate day = from; !day.isAfter(today) && count < 5; day = day.plusDays(3)) {
      Visit visit =
          visit(p, day, LocalTime.of(14, 0), VisitEvidence.PROBABLE_PRESENCE, "LEISURE");
      visit.setEndedAt(day.atTime(16, 30).atZone(MOSCOW).toInstant());
      visits.add(visit);
      activities.add(
          activity(
              p,
              ActivityType.ROUTE_SELECTED,
              "demo-route-short",
              day.atTime(14, 5).atZone(MOSCOW).toInstant(),
              Map.of("routeId", "demo-route-short", "durationMin", 45, "demo", true)));
      activities.add(
          activity(
              p,
              ActivityType.ARTWORK_VIEWED,
              "demo-art-axis",
              day.atTime(14, 20).atZone(MOSCOW).toInstant(),
              Map.of()));
      count++;
    }
    activities.add(
        activity(
            p,
            ActivityType.EVENT_VIEWED,
            eventId,
            today.atTime(9, 0).atZone(MOSCOW).toInstant(),
            Map.of()));
  }

  private void seedWorkday(LocalDate from, LocalDate today, List<Visit> visits, List<Activity> activities) {
    DemoProfile p = DemoProfile.WORKDAY;
    LocalDate day = from.plusDays(1);
    while (!day.isAfter(today)) {
      if (day.getDayOfWeek().getValue() <= 5) {
        visits.add(visit(p, day, LocalTime.of(13, 0), VisitEvidence.SELF_REPORTED, "WORK"));
        activities.add(
            activity(
                p,
                ActivityType.PURPOSE_SELECTED,
                null,
                day.atTime(12, 50).atZone(MOSCOW).toInstant(),
                Map.of("purpose", "WORK")));
      }
      day = day.plusDays(7);
    }
  }

  private void seedSocial(LocalDate from, LocalDate today, List<Visit> visits, List<Activity> activities) {
    DemoProfile p = DemoProfile.SOCIAL;
    LocalDate day = today.minusDays(1);
    if (day.isBefore(from)) {
      day = from;
    }
    visits.add(visit(p, day, LocalTime.of(17, 0), VisitEvidence.SELF_REPORTED, "SOCIAL"));
    activities.add(
        activity(
            p,
            ActivityType.PURPOSE_SELECTED,
            null,
            day.atTime(16, 50).atZone(MOSCOW).toInstant(),
            Map.of("purpose", "SOCIAL")));
    activities.add(
        activity(
            p,
            ActivityType.PORTRAIT_SHARED,
            null,
            day.atTime(17, 10).atZone(MOSCOW).toInstant(),
            Map.of("demo", true)));
  }

  private void seedEventGoer(
      LocalDate from,
      LocalDate today,
      String eventId,
      List<Visit> visits,
      List<Activity> activities,
      List<TicketRecord> tickets) {
    DemoProfile p = DemoProfile.EVENT_GOER;
    LocalDate day = today.minusDays(3);
    if (day.isBefore(from)) {
      day = from;
    }
    visits.add(visit(p, day, LocalTime.of(19, 0), VisitEvidence.TICKET_VALIDATED, "EVENT"));
    tickets.add(
        new TicketRecord(
            uuid("ticket", "event-val"),
            TICKET_SOURCE,
            "DEMO-SCEN-VAL-EVENT",
            eventId,
            TicketStatus.VALIDATED,
            day.atTime(19, 0).atZone(MOSCOW).toInstant(),
            p.visitorId()));
    activities.add(
        activity(
            p,
            ActivityType.EVENT_REGISTERED,
            eventId,
            day.minusDays(1).atTime(10, 0).atZone(MOSCOW).toInstant(),
            Map.of()));
    activities.add(
        activity(
            p,
            ActivityType.EVENT_ATTENDED,
            eventId,
            day.atTime(19, 0).atZone(MOSCOW).toInstant(),
            Map.of("source", "demo-scenario")));
  }

  private void seedUnknownGoal(
      LocalDate from, LocalDate today, List<Visit> visits, List<Activity> activities) {
    DemoProfile p = DemoProfile.UNKNOWN_GOAL;
    LocalDate day = today.minusDays(4);
    if (day.isBefore(from)) {
      day = from;
    }
    // Null purpose → UNKNOWN in analytics.
    visits.add(visit(p, day, LocalTime.of(15, 0), VisitEvidence.SELF_REPORTED, null));
    activities.add(
        activity(
            p,
            ActivityType.ARTWORK_SCANNED,
            "demo-art-beacon",
            day.atTime(15, 10).atZone(MOSCOW).toInstant(),
            Map.of("source", "qr")));
  }

  private void seedAnonymousDigital(
      LocalDate from, LocalDate today, String eventId, List<Activity> activities) {
    DemoProfile p = DemoProfile.ANON_DIGITAL;
    // Digital interest without observed visit (online-only).
    activities.add(
        activity(
            p,
            ActivityType.EVENT_VIEWED,
            eventId,
            today.atTime(8, 0).atZone(MOSCOW).toInstant(),
            Map.of("source", "qr")));
    activities.add(
        activity(
            p,
            ActivityType.EVENT_FAVORITED,
            eventId,
            today.atTime(8, 5).atZone(MOSCOW).toInstant(),
            Map.of()));
    activities.add(
        activity(
            p,
            ActivityType.EVENT_PURCHASE_INTENT,
            eventId,
            from.plusDays(2).atTime(20, 0).atZone(MOSCOW).toInstant(),
            Map.of()));
  }

  private void seedCrmContact(LocalDate from, LocalDate today, List<Visit> visits, List<Activity> activities) {
    DemoProfile p = DemoProfile.CRM_CONTACT;
    LocalDate day = today.minusDays(5);
    if (day.isBefore(from)) {
      day = from;
    }
    visits.add(visit(p, day, LocalTime.of(12, 0), VisitEvidence.SELF_REPORTED, "OTHER"));
    visits.add(
        visit(p, today.minusDays(1).isBefore(from) ? from : today.minusDays(1), LocalTime.of(12, 30),
            VisitEvidence.SELF_REPORTED, "OTHER"));
    activities.add(
        activity(
            p,
            ActivityType.PURPOSE_SELECTED,
            null,
            day.atTime(11, 50).atZone(MOSCOW).toInstant(),
            Map.of("purpose", "OTHER")));
  }

  private void grant(UUID visitorId, ConsentType type, Instant at) {
    consentRepository.save(new Consent(UUID.randomUUID(), visitorId, type, true, at));
  }

  private Visit visit(
      DemoProfile profile, LocalDate day, LocalTime time, VisitEvidence evidence, String purpose) {
    Instant started = day.atTime(time).atZone(MOSCOW).toInstant();
    Visit visit =
        new Visit(
            uuid("visit", profile.name() + "-" + day.format(DAY_KEY)),
            profile.visitorId(),
            day,
            started,
            evidence);
    visit.setPurpose(purpose);
    return visit;
  }

  private Activity activity(
      DemoProfile profile,
      ActivityType type,
      String targetId,
      Instant at,
      Map<String, Object> properties) {
    return new Activity(
        uuid("act", profile.name() + "-" + type.name() + "-" + at.toEpochMilli()),
        profile.visitorId(),
        type,
        type == ActivityType.EVENT_ATTENDED ? ActivitySource.SERVER : ActivitySource.CLIENT,
        targetId,
        properties,
        at);
  }

  static UUID uuid(String kind, String key) {
    return UUID.nameUUIDFromBytes(("ges2-demo|" + kind + "|" + key).getBytes(StandardCharsets.UTF_8));
  }

  /**
   * Fixed demo profiles. Emails use {@code @example.invalid} only. UUIDs are deterministic so
   * force-reseed can purge without guessing.
   */
  enum DemoProfile {
    ART_LOVER("demo-art@example.invalid", true, true),
    LEISURE_REPEAT("demo-leisure@example.invalid", true, false),
    WORKDAY(null, false, false),
    SOCIAL("demo-social@example.invalid", false, true),
    EVENT_GOER("demo-event@example.invalid", false, false),
    UNKNOWN_GOAL(null, false, false),
    ANON_DIGITAL(null, false, false),
    CRM_CONTACT("demo-crm@example.invalid", false, true);

    private final String email;
    private final boolean geolocation;
    private final boolean marketing;

    DemoProfile(String email, boolean geolocation, boolean marketing) {
      this.email = email;
      this.geolocation = geolocation;
      this.marketing = marketing;
    }

    UUID visitorId() {
      return uuid("visitor", name());
    }

    String email() {
      return email;
    }

    boolean geolocation() {
      return geolocation;
    }

    boolean marketing() {
      return marketing;
    }
  }
}
