package ru.ges2.portrait.dto;

import java.util.List;
import java.util.Map;

public record VisitorStatsResponse(
    long seed,
    int interactions,
    Map<String, Integer> countsByCategory,
    Map<String, Integer> countsByAction,
    List<String> favoriteIds,
    int visits,
    Map<String, Integer> actionWeights) {}
