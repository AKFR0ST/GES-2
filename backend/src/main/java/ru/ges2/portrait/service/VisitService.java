package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.PresenceVerdict;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.domain.VisitGoal;
import ru.ges2.portrait.dto.CheckInRequest;
import ru.ges2.portrait.dto.CheckOutRequest;
import ru.ges2.portrait.dto.VisitResponse;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.exception.ApiException;
import ru.ges2.portrait.repository.VisitRepository;

/**
 * Observed digital visits: one profile + Moscow calendar date = one visit. Repeat check-ins do not
 * increase the count; stronger evidence may raise the signal, weaker never lowers it. Concurrent
 * unique (visitor_id, visit_date) conflicts recover in a fresh transaction after PostgreSQL aborts
 * the insert transaction.
 */
@Service
public class VisitService {

  public static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  /** Server-chosen demo accuracy (~20 m). Not a client GPS reading. */
  public static final double DEMO_ACCURACY_METERS = 20.0;

  private static final String DURATION_NOTE =
      "Оценка длительности только для этой наблюдаемой подвыборки — не показатель всей аудитории.";

  private final VisitorService visitorService;
  private final VisitRepository visitRepository;
  private final GeofenceService geofenceService;
  private final DemoCheckInGate demoCheckInGate;
  private final Ges2Properties properties;
  private final Clock clock;
  private final TransactionTemplate transactionTemplate;
  private final TransactionalConflictRecovery conflictRecovery;

  public VisitService(
      VisitorService visitorService,
      VisitRepository visitRepository,
      GeofenceService geofenceService,
      DemoCheckInGate demoCheckInGate,
      Ges2Properties properties,
      Clock clock,
      PlatformTransactionManager transactionManager,
      TransactionalConflictRecovery conflictRecovery) {
    this.visitorService = visitorService;
    this.visitRepository = visitRepository;
    this.geofenceService = geofenceService;
    this.demoCheckInGate = demoCheckInGate;
    this.properties = properties;
    this.clock = clock;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
    // Isolated write TX so a unique conflict does not abort a caller's outer transaction.
    this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    this.conflictRecovery = conflictRecovery;
  }

  public VisitResponse checkIn(Optional<UUID> cookieVisitorId, CheckInRequest request) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    requirePersonalization(visitor);

    boolean voluntary = Boolean.TRUE.equals(request != null ? request.voluntary() : null);
    boolean hasGeo =
        request != null
            && request.latitude() != null
            && request.longitude() != null
            && request.accuracyMeters() != null;

    VisitEvidence incoming;
    PresenceVerdict presence;
    String message;

    if (hasGeo) {
      if (!visitorService.hasGranted(visitor.getId(), ConsentType.GEOLOCATION)) {
        throw new ApiException(
            HttpStatus.FORBIDDEN,
            "geolocation_consent_required",
            "GEOLOCATION consent is required for a geofence check-in. Deny does not block the app — use voluntary check-in instead.");
      }
      // Coordinates exist only for this verdict; never log or persist them.
      presence =
          geofenceService.evaluate(
              request.latitude(), request.longitude(), request.accuracyMeters());
      switch (presence) {
        case PROBABLE_INSIDE -> {
          incoming = VisitEvidence.PROBABLE_PRESENCE;
          message = "Вероятное присутствие записано (демо-геозона). Геолокация — не билет.";
        }
        case OUTSIDE -> throw new ApiException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            "outside_geofence",
            "Геолокация указывает на место вне демо-радиуса. Можно отметить визит добровольно.");
        case UNCERTAIN -> throw new ApiException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            "uncertain_presence",
            "Точность геолокации слишком низкая, чтобы подтвердить присутствие. Можно отметить визит добровольно.");
        default -> throw new ApiException(
            HttpStatus.INTERNAL_SERVER_ERROR, "internal_error", "Unexpected presence verdict");
      }
    } else if (voluntary) {
      incoming = VisitEvidence.SELF_REPORTED;
      presence = PresenceVerdict.UNCERTAIN;
      message = "Добровольная отметка визита (ниже доказательность).";
    } else {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "check_in_mode_required",
          "Укажите voluntary=true или координаты latitude/longitude/accuracyMeters");
    }

    return persistObservedVisit(visitor, incoming, presence.name(), message, request);
  }

  /**
   * Jury demo check-in: virtual coords from server geofence center (never client GPS). Evidence is
   * {@link VisitEvidence#DEMO_SIMULATED} — not real presence. Requires demo profile + flag.
   */
  public VisitResponse demoCheckIn(Optional<UUID> cookieVisitorId, CheckInRequest request) {
    if (!demoCheckInGate.isAvailable()) {
      throw new ApiException(
          HttpStatus.FORBIDDEN,
          "demo_checkin_unavailable",
          "Demo check-in is disabled (requires Spring profile demo and GES2_DEMO_CHECKIN_ENABLED=true)");
    }

    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    requirePersonalization(visitor);

    // Virtual coords from server config only — never accept or store client lat/lon on this path.
    double lat = properties.getGeofence().getCenterLat();
    double lon = properties.getGeofence().getCenterLon();
    PresenceVerdict presence = geofenceService.evaluate(lat, lon, DEMO_ACCURACY_METERS);
    if (presence != PresenceVerdict.PROBABLE_INSIDE) {
      throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          "demo_geofence_misconfigured",
          "Demo geofence center/accuracy does not evaluate as inside — check server config");
    }

    String message =
        "Демо-симуляция посещения ГЭС-2 (DEMO_SIMULATED). Это не реальное присутствие и не повышает уверенность в физическом визите.";
    return persistObservedVisit(
        visitor, VisitEvidence.DEMO_SIMULATED, "DEMO_SIMULATED", message, request);
  }

  @Transactional
  public VisitResponse checkOut(Optional<UUID> cookieVisitorId, CheckOutRequest request) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    requirePersonalization(visitor);

    LocalDate visitDate = LocalDate.now(clock.withZone(MOSCOW));
    Visit visit =
        visitRepository
            .findByVisitorIdAndVisitDate(visitor.getId(), visitDate)
            .orElseThrow(
                () ->
                    new ApiException(
                        HttpStatus.NOT_FOUND,
                        "visit_not_found",
                        "No observed visit for today to check out from"));

    Instant now = clock.instant();
    if (visit.getEndedAt() == null) {
      visit.setEndedAt(now);
      visitRepository.save(visit);
    }

    Long durationSeconds = null;
    String durationNote = null;
    if (visit.getStartedAt() != null && visit.getEndedAt() != null) {
      durationSeconds =
          Math.max(0, visit.getEndedAt().getEpochSecond() - visit.getStartedAt().getEpochSecond());
      durationNote = DURATION_NOTE;
    }

    String mode =
        request != null && Boolean.TRUE.equals(request.voluntary())
            ? "Добровольный уход отмечен."
            : "Уход отмечен.";
    return VisitResponse.from(visit, false, "CHECK_OUT", mode, durationSeconds, durationNote);
  }

  /**
   * Upsert an observed visit from a trusted VALIDATED ticket link. Creates EVENT_ATTENDED exactly
   * once via {@link TicketAttendanceService}.
   */
  public Visit upsertFromTrustedTicket(UUID visitorId, Instant occurredAt) {
    LocalDate visitDate = occurredAt.atZone(MOSCOW).toLocalDate();
    try {
      return transactionTemplate.execute(status -> upsertTicketOnce(visitorId, occurredAt, visitDate));
    } catch (RuntimeException ex) {
      if (!TransactionalConflictRecovery.isIntegrityViolation(ex)) {
        throw ex;
      }
      return conflictRecovery.inNewTransaction(
          () -> resolveTicketAfterConflict(visitorId, visitDate));
    }
  }

  private Visit upsertTicketOnce(UUID visitorId, Instant occurredAt, LocalDate visitDate) {
    Optional<Visit> existing = visitRepository.findByVisitorIdAndVisitDate(visitorId, visitDate);
    if (existing.isPresent()) {
      Visit visit = existing.get();
      raiseEvidence(visit, VisitEvidence.TICKET_VALIDATED);
      return visitRepository.save(visit);
    }
    Visit visit =
        new Visit(UUID.randomUUID(), visitorId, visitDate, occurredAt, VisitEvidence.TICKET_VALIDATED);
    return visitRepository.saveAndFlush(visit);
  }

  private Visit resolveTicketAfterConflict(UUID visitorId, LocalDate visitDate) {
    Visit raced =
        visitRepository
            .findByVisitorIdAndVisitDate(visitorId, visitDate)
            .orElseThrow(
                () ->
                    new ApiException(
                        HttpStatus.CONFLICT,
                        "visit_conflict",
                        "Конфликт одновременной записи визита"));
    raiseEvidence(raced, VisitEvidence.TICKET_VALIDATED);
    return visitRepository.save(raced);
  }

  private void requirePersonalization(Visitor visitor) {
    if (!visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION)) {
      throw new ApiException(
          HttpStatus.FORBIDDEN,
          "personalization_required",
          "PERSONALIZATION consent is required to record an observed visit");
    }
  }

  private VisitResponse persistObservedVisit(
      Visitor visitor,
      VisitEvidence incoming,
      String presence,
      String message,
      CheckInRequest request) {
    Instant now = clock.instant();
    LocalDate visitDate = LocalDate.now(clock.withZone(MOSCOW));
    try {
      return transactionTemplate.execute(
          status -> persistOnce(visitor, incoming, presence, message, request, now, visitDate));
    } catch (RuntimeException ex) {
      if (!TransactionalConflictRecovery.isIntegrityViolation(ex)) {
        throw ex;
      }
      return conflictRecovery.inNewTransaction(
          () -> resolveVisitAfterConflict(visitor, incoming, presence, message, request, visitDate));
    }
  }

  private VisitResponse persistOnce(
      Visitor visitor,
      VisitEvidence incoming,
      String presence,
      String message,
      CheckInRequest request,
      Instant now,
      LocalDate visitDate) {
    Optional<Visit> existing = visitRepository.findByVisitorIdAndVisitDate(visitor.getId(), visitDate);

    if (existing.isPresent()) {
      Visit visit = existing.get();
      boolean raised = raiseEvidence(visit, incoming);
      maybeBindPurpose(visit, request);
      visitRepository.save(visit);
      String detail =
          raised
              ? message + " Визит на сегодня уже есть; доказательность повышена."
              : message + " Визит на сегодня уже есть; повторная отметка не увеличила счётчик.";
      return VisitResponse.from(visit, false, presence, detail);
    }

    Visit visit = new Visit(UUID.randomUUID(), visitor.getId(), visitDate, now, incoming);
    maybeBindPurpose(visit, request);
    visitRepository.saveAndFlush(visit);
    return VisitResponse.from(visit, true, presence, message);
  }

  private VisitResponse resolveVisitAfterConflict(
      Visitor visitor,
      VisitEvidence incoming,
      String presence,
      String message,
      CheckInRequest request,
      LocalDate visitDate) {
    Visit raced =
        visitRepository
            .findByVisitorIdAndVisitDate(visitor.getId(), visitDate)
            .orElseThrow(
                () ->
                    new ApiException(
                        HttpStatus.CONFLICT,
                        "visit_conflict",
                        "Конфликт одновременной записи визита"));
    raiseEvidence(raced, incoming);
    maybeBindPurpose(raced, request);
    visitRepository.save(raced);
    return VisitResponse.from(
        raced, false, presence, message + " Одновременные отметки сошлись в один визит.");
  }

  private static boolean raiseEvidence(Visit visit, VisitEvidence incoming) {
    if (incoming.strongerThan(visit.getEvidence())) {
      visit.setEvidence(incoming);
      return true;
    }
    return false;
  }

  private static void maybeBindPurpose(Visit visit, CheckInRequest request) {
    if (request == null || !Boolean.TRUE.equals(request.confirmPurpose())) {
      return;
    }
    // Explicit in-context confirmation only — never auto-bind from PURPOSE_SELECTED intent.
    String raw = request.purpose();
    if (raw == null || raw.isBlank()) {
      // Skip / «Не хочу указывать» → UNKNOWN (null purpose maps to VisitGoal.UNKNOWN).
      visit.setPurpose(null);
      return;
    }
    VisitGoal goal = VisitGoal.fromPurpose(raw);
    if (goal == VisitGoal.UNKNOWN) {
      visit.setPurpose(null);
      return;
    }
    // Reject free-text that collapses to OTHER only when it is not a known vocabulary code.
    String normalized = raw.trim().toUpperCase(java.util.Locale.ROOT);
    boolean known =
        java.util.Arrays.stream(VisitGoal.values())
            .anyMatch(g -> g != VisitGoal.UNKNOWN && g.name().equals(normalized));
    if (!known) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "invalid_purpose",
          "purpose must be one of ART, LEISURE, WORK, SOCIAL, EVENT, OTHER, UNKNOWN");
    }
    visit.setPurpose(goal.name());
  }
}
