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
    /**
     * Sum of imported counter entrances for the Moscow day (null when none). Never summed with
     * digital interactions or ticket records — a separate metric from observed digital visits.
     */
    Integer estimatedTotalVisits,
    /** OBSERVED = live voluntary digital activity; ARTIFICIAL = explicitly labeled demo mode. */
    String dataMode,
    int suppressionThreshold) {}
