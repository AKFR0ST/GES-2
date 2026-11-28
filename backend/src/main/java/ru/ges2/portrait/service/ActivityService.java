package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import ru.ges2.portrait.domain.ActivitySource;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.dto.ActivityResponse;
import ru.ges2.portrait.dto.RecordActivityRequest;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.exception.ApiException;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.ArtworkRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;

/**
 * Client activity recording with semantic dedupe so portrait/analytics are not inflated by spam
 * clicks. Identity key {@code eventId} remains idempotent; additional rules collapse meaningful
 * duplicates to the prior row ({@code duplicate=true}). Concurrent PK conflicts recover in a fresh
 * transaction after PostgreSQL aborts the insert transaction (never re-read in the aborted TX).
 */
@Service
public class ActivityService {

  public static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");
  private static final long VIEW_WINDOW_MINUTES = 15;

  private final VisitorService visitorService;
  private final ActivityRepository activityRepository;
  private final CulturalEventRepository eventRepository;
  private final ArtworkRepository artworkRepository;
  private final Clock clock;
  private final TransactionTemplate transactionTemplate;
  private final TransactionalConflictRecovery conflictRecovery;

  public ActivityService(
      VisitorService visitorService,
      ActivityRepository activityRepository,
      CulturalEventRepository eventRepository,
      ArtworkRepository artworkRepository,
      Clock clock,
      PlatformTransactionManager transactionManager,
      TransactionalConflictRecovery conflictRecovery) {
    this.visitorService = visitorService;
    this.activityRepository = activityRepository;
    this.eventRepository = eventRepository;
    this.artworkRepository = artworkRepository;
    this.clock = clock;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
    // Isolated write TX so a PK conflict does not abort a caller's outer transaction.
    this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    this.conflictRecovery = conflictRecovery;
  }

  public ActivityResponse record(Optional<UUID> cookieVisitorId, RecordActivityRequest request) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    if (!visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION)) {
      throw new ApiException(
          HttpStatus.FORBIDDEN,
          "personalization_required",
          "PERSONALIZATION consent is required to record activities");
    }
    if (request.type() == null || !request.type().isClientAllowed()) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "illegal_activity_type",
          "Activity type is not allowed from the client API: " + request.type());
    }
    validateTarget(request.type(), request.targetId());

    Map<String, Object> properties =
        request.properties() == null
            ? new LinkedHashMap<>()
            : new LinkedHashMap<>(request.properties());

    try {
      return transactionTemplate.execute(
          status -> recordOnce(visitor.getId(), request, properties));
    } catch (RuntimeException ex) {
      if (!TransactionalConflictRecovery.isIntegrityViolation(ex)) {
        throw ex;
      }
      // PostgreSQL aborted the insert TX — re-read only in a new transaction.
      return conflictRecovery.inNewTransaction(
          () -> resolveAfterConflict(visitor.getId(), request, properties));
    }
  }

  private ActivityResponse recordOnce(
      UUID visitorId, RecordActivityRequest request, Map<String, Object> properties) {
    Optional<Activity> existing = activityRepository.findById(request.eventId());
    if (existing.isPresent()) {
      return resolveDuplicate(existing.get(), visitorId, request, properties);
    }

    Optional<Activity> semantic = findSemanticDuplicate(visitorId, request, properties);
    if (semantic.isPresent()) {
      return ActivityResponse.from(semantic.get(), true);
    }

    Activity activity =
        new Activity(
            request.eventId(),
            visitorId,
            request.type(),
            ActivitySource.CLIENT,
            request.targetId(),
            properties,
            clock.instant());
    return ActivityResponse.from(activityRepository.saveAndFlush(activity), false);
  }

  private ActivityResponse resolveAfterConflict(
      UUID visitorId, RecordActivityRequest request, Map<String, Object> properties) {
    Activity raced =
        activityRepository
            .findById(request.eventId())
            .orElseThrow(
                () ->
                    new ApiException(
                        HttpStatus.CONFLICT,
                        "activity_conflict",
                        "Activity id conflict under concurrent write"));
    return resolveDuplicate(raced, visitorId, request, properties);
  }

  private Optional<Activity> findSemanticDuplicate(
      UUID visitorId, RecordActivityRequest request, Map<String, Object> properties) {
    List<Activity> history = activityRepository.findByVisitorIdOrderByOccurredAtAsc(visitorId);
    Instant now = clock.instant();
    LocalDate today = LocalDate.now(clock.withZone(MOSCOW));

    return switch (request.type()) {
      case EVENT_VIEWED ->
          history.stream()
              .filter(a -> a.getType() == ActivityType.EVENT_VIEWED)
              .filter(a -> Objects.equals(a.getTargetId(), request.targetId()))
              .filter(a -> a.getOccurredAt().isAfter(now.minus(VIEW_WINDOW_MINUTES, ChronoUnit.MINUTES)))
              .reduce((first, second) -> second);
      case EVENT_REGISTERED, EVENT_PURCHASE_INTENT ->
          history.stream()
              .filter(a -> a.getType() == request.type())
              .filter(a -> Objects.equals(a.getTargetId(), request.targetId()))
              .reduce((first, second) -> second);
      case ARTWORK_SCANNED ->
          history.stream()
              .filter(a -> a.getType() == ActivityType.ARTWORK_SCANNED)
              .filter(a -> Objects.equals(a.getTargetId(), request.targetId()))
              .filter(
                  a ->
                      a.getOccurredAt()
                          .atZone(MOSCOW)
                          .toLocalDate()
                          .equals(today))
              .reduce((first, second) -> second);
      case PURPOSE_SELECTED -> {
        Object purpose = properties.get("purpose");
        yield history.stream()
            .filter(a -> a.getType() == ActivityType.PURPOSE_SELECTED)
            .filter(a -> Objects.equals(a.getProperties().get("purpose"), purpose))
            .filter(a -> a.getOccurredAt().isAfter(now.minus(VIEW_WINDOW_MINUTES, ChronoUnit.MINUTES)))
            .reduce((first, second) -> second);
      }
      case ROUTE_SELECTED -> {
        Object routeId = properties.get("routeId");
        yield history.stream()
            .filter(a -> a.getType() == ActivityType.ROUTE_SELECTED)
            .filter(a -> Objects.equals(a.getProperties().get("routeId"), routeId))
            .filter(a -> a.getOccurredAt().isAfter(now.minus(VIEW_WINDOW_MINUTES, ChronoUnit.MINUTES)))
            .reduce((first, second) -> second);
      }
      default -> Optional.empty();
    };
  }

  private ActivityResponse resolveDuplicate(
      Activity existing,
      UUID visitorId,
      RecordActivityRequest request,
      Map<String, Object> properties) {
    if (samePayload(existing, visitorId, request, properties)) {
      return ActivityResponse.from(existing, true);
    }
    throw new ApiException(
        HttpStatus.CONFLICT,
        "activity_conflict",
        "eventId already used with a different activity payload");
  }

  private boolean samePayload(
      Activity existing,
      UUID visitorId,
      RecordActivityRequest request,
      Map<String, Object> properties) {
    return existing.getVisitorId().equals(visitorId)
        && existing.getType() == request.type()
        && Objects.equals(existing.getTargetId(), request.targetId())
        && Objects.equals(existing.getProperties(), properties);
  }

  private void validateTarget(ActivityType type, String targetId) {
    switch (type) {
      case EVENT_VIEWED,
          EVENT_FAVORITED,
          EVENT_UNFAVORITED,
          EVENT_REGISTERED,
          EVENT_PURCHASE_INTENT -> {
        if (targetId == null || targetId.isBlank()) {
          throw new ApiException(
              HttpStatus.BAD_REQUEST, "validation_error", "targetId is required for " + type);
        }
        if (!eventRepository.existsById(targetId)) {
          throw new ApiException(
              HttpStatus.NOT_FOUND, "not_found", "Event not found: " + targetId);
        }
      }
      case ARTWORK_VIEWED, ARTWORK_SCANNED -> {
        if (targetId == null || targetId.isBlank()) {
          throw new ApiException(
              HttpStatus.BAD_REQUEST, "validation_error", "targetId is required for " + type);
        }
        if (!artworkRepository.existsById(targetId)) {
          throw new ApiException(
              HttpStatus.NOT_FOUND, "not_found", "Artwork not found: " + targetId);
        }
      }
      default -> {
        // purpose/route/share may omit target
      }
    }
  }
}
