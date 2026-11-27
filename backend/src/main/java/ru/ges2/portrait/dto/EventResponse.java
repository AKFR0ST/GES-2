package ru.ges2.portrait.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import ru.ges2.portrait.domain.EventCategory;
import ru.ges2.portrait.entity.CulturalEvent;

public record EventResponse(
    String id,
    String title,
    String description,
    EventCategory category,
    Instant startsAt,
    BigDecimal price,
    List<String> tags,
    String location,
    String registrationUrl) {

  public static EventResponse from(CulturalEvent event) {
    return new EventResponse(
        event.getId(),
        event.getTitle(),
        event.getDescription(),
        event.getCategory(),
        event.getStartsAt(),
        event.getPrice(),
        List.copyOf(event.getTags()),
        event.getLocation(),
        event.getRegistrationUrl());
  }
}
