package ru.ges2.portrait.dto;

/**
 * Reserved response shape for health checks. Stage 1 controller returns a simple map; this DTO
 * keeps the dto package ready for later typed responses.
 */
public record HealthResponse(String status) {}
