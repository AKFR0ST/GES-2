package ru.ges2.portrait.dto;

/**
 * Check-in payload. Coordinates are accepted only for an immediate geofence verdict and must never
 * be persisted. {@code voluntary=true} is the lower-evidence path when GPS is denied/unavailable.
 */
public record CheckInRequest(
    /** When true, record SELF_REPORTED without coordinates. */
    Boolean voluntary,
    Double latitude,
    Double longitude,
    Double accuracyMeters,
    /**
     * When true with a purpose value, bind purpose to this visit (explicit in-context confirmation).
     * PURPOSE_SELECTED activities alone are intent only and do not auto-bind.
     */
    Boolean confirmPurpose,
    String purpose) {}
