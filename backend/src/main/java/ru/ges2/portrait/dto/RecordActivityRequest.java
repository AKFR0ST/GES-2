package ru.ges2.portrait.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;
import ru.ges2.portrait.domain.ActivityType;

/**
 * Client activity payload. visitorId and source must not be trusted from the client — server sets
 * them from the cookie and CLIENT source.
 */
public record RecordActivityRequest(
    @NotNull UUID eventId,
    @NotNull ActivityType type,
    @Size(max = 64) String targetId,
    Map<String, Object> properties) {}
