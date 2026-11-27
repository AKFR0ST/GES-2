package ru.ges2.portrait.service;

import java.util.Map;

/**
 * Aggregate research/calibration snapshot. Never turned into personal events. Emulator configs must
 * mark demo corrections rather than claiming live survey truth.
 */
public record ResearchCalibration(
    String source,
    String period,
    String label,
    boolean emulator,
    Double missedEntryShareP,
    Double missedEntrySharePMin,
    Double missedEntrySharePMax,
    String errorNature,
    Double avgVisitFrequency,
    Map<String, Object> params) {}
