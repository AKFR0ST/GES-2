package ru.ges2.portrait.dto;

/**
 * Public runtime capabilities for the visitor UI. Security-sensitive features must still be
 * enforced server-side — this is discovery only.
 */
public record CapabilitiesResponse(
    /** True only when Spring profile {@code demo} is active and {@code GES2_DEMO_CHECKIN_ENABLED}. */
    boolean demoCheckInEnabled) {}
