package ru.ges2.portrait.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.entity.Activity;

public record ActivityResponse(
    UUID eventId,
    ActivityType type,
    String targetId,
    Map<String, Object> properties,
    Instant occurredAt,
    boolean duplicate) {

  public static ActivityResponse from(Activity activity, boolean duplicate) {
    return new ActivityResponse(
        activity.getId(),
        activity.getType(),
        activity.getTargetId(),
        Map.copyOf(activity.getProperties()),
        activity.getOccurredAt(),
        duplicate);
  }
}
