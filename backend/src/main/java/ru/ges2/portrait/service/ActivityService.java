package ru.ges2.portrait.service;

import java.time.Clock;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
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

@Service
public class ActivityService {

  private final VisitorService visitorService;
  private final ActivityRepository activityRepository;
  private final CulturalEventRepository eventRepository;
  private final ArtworkRepository artworkRepository;
  private final Clock clock;

  public ActivityService(
      VisitorService visitorService,
      ActivityRepository activityRepository,
      CulturalEventRepository eventRepository,
      ArtworkRepository artworkRepository,
      Clock clock) {
    this.visitorService = visitorService;
    this.activityRepository = activityRepository;
    this.eventRepository = eventRepository;
    this.artworkRepository = artworkRepository;
    this.clock = clock;
  }

  @Transactional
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

    Optional<Activity> existing = activityRepository.findById(request.eventId());
    if (existing.isPresent()) {
      return resolveDuplicate(existing.get(), visitor.getId(), request, properties);
    }

    Activity activity =
        new Activity(
            request.eventId(),
            visitor.getId(),
            request.type(),
            ActivitySource.CLIENT,
            request.targetId(),
            properties,
            clock.instant());
    try {
      return ActivityResponse.from(activityRepository.saveAndFlush(activity), false);
    } catch (DataIntegrityViolationException ex) {
      Activity raced =
          activityRepository
              .findById(request.eventId())
              .orElseThrow(
                  () ->
                      new ApiException(
                          HttpStatus.CONFLICT,
                          "activity_conflict",
                          "Activity id conflict under concurrent write"));
      return resolveDuplicate(raced, visitor.getId(), request, properties);
    }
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
