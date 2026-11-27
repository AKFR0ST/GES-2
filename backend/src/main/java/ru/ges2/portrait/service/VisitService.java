package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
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
 * increase the count; stronger evidence may raise the signal, weaker never lowers it.
 */
@Service
public class VisitService {

  public static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  private static final String DURATION_NOTE =
      "Оценка длительности только для этой наблюдаемой подвыборки — не показатель всей аудитории.";

  private final VisitorService visitorService;
  private final VisitRepository visitRepository;
  private final GeofenceService geofenceService;
  private final Clock clock;

  public VisitService(
      VisitorService visitorService,
      VisitRepository visitRepository,
      GeofenceService geofenceService,
      Clock clock) {
    this.visitorService = visitorService;
    this.visitRepository = visitRepository;
    this.geofenceService = geofenceService;
    this.clock = clock;
  }

  @Transactional
  public VisitResponse checkIn(Optional<UUID> cookieVisitorId, CheckInRequest request) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    if (!visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION)) {
      throw new ApiException(
          HttpStatus.FORBIDDEN,
          "personalization_required",
          "PERSONALIZATION consent is required to record an observed visit");
    }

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
      presence = geofenceService.evaluate(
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

    Instant now = clock.instant();
    LocalDate visitDate = LocalDate.now(clock.withZone(MOSCOW));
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
      return VisitResponse.from(visit, false, presence.name(), detail);
    }

    Visit visit = new Visit(UUID.randomUUID(), visitor.getId(), visitDate, now, incoming);
    maybeBindPurpose(visit, request);
    try {
      visitRepository.saveAndFlush(visit);
      return VisitResponse.from(visit, true, presence.name(), message);
    } catch (DataIntegrityViolationException ex) {
      Visit raced =
          visitRepository
              .findByVisitorIdAndVisitDate(visitor.getId(), visitDate)
              .orElseThrow(
                  () ->
                      new ApiException(
                          HttpStatus.CONFLICT, "visit_conflict", "Конфликт одновременной записи визита"));
      raiseEvidence(raced, incoming);
      maybeBindPurpose(raced, request);
      visitRepository.save(raced);
      return VisitResponse.from(
          raced, false, presence.name(), message + " Одновременные отметки сошлись в один визит.");
    }
  }

  @Transactional
  public VisitResponse checkOut(Optional<UUID> cookieVisitorId, CheckOutRequest request) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    if (!visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION)) {
      throw new ApiException(
          HttpStatus.FORBIDDEN,
          "personalization_required",
          "PERSONALIZATION consent is required to check out");
    }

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
      durationSeconds = Math.max(0, visit.getEndedAt().getEpochSecond() - visit.getStartedAt().getEpochSecond());
      durationNote = DURATION_NOTE;
    }

    String mode =
        request != null && Boolean.TRUE.equals(request.voluntary())
            ? "Добровольный уход отмечен."
            : "Уход отмечен.";
    return VisitResponse.from(
        visit, false, "CHECK_OUT", mode, durationSeconds, durationNote);
  }

  /**
   * Upsert an observed visit from a trusted VALIDATED ticket link. Creates EVENT_ATTENDED exactly
   * once via {@link TicketAttendanceService}.
   */
  @Transactional
  public Visit upsertFromTrustedTicket(UUID visitorId, Instant occurredAt) {
    LocalDate visitDate = occurredAt.atZone(MOSCOW).toLocalDate();
    Optional<Visit> existing = visitRepository.findByVisitorIdAndVisitDate(visitorId, visitDate);
    if (existing.isPresent()) {
      Visit visit = existing.get();
      raiseEvidence(visit, VisitEvidence.TICKET_VALIDATED);
      return visitRepository.save(visit);
    }
    Visit visit =
        new Visit(UUID.randomUUID(), visitorId, visitDate, occurredAt, VisitEvidence.TICKET_VALIDATED);
    try {
      return visitRepository.saveAndFlush(visit);
    } catch (DataIntegrityViolationException ex) {
      Visit raced =
          visitRepository
              .findByVisitorIdAndVisitDate(visitorId, visitDate)
              .orElseThrow();
      raiseEvidence(raced, VisitEvidence.TICKET_VALIDATED);
      return visitRepository.save(raced);
    }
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
