package ru.ges2.portrait.dto;

import java.util.Map;

/**
 * Public collective-canvas aggregates for one Moscow calendar day. No visitor ids, emails,
 * per-user events, or exact action times.
 */
public record CanvasAggregateResponse(
    String date,
    long seed,
    String revision,
    int observedProfiles,
    int interactions,
    Map<String, Integer> countsByCategory,
    Map<String, Integer> countsByAction,
    /** Null until Stage 5 counter/ticket import. Never treat digital interactions as visits. */
    Integer estimatedTotalVisits,
    /** OBSERVED = live voluntary digital activity; ARTIFICIAL = explicitly labeled demo mode. */
    String dataMode,
    int suppressionThreshold) {}
