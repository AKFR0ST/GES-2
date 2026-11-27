package ru.ges2.portrait.service;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.dto.ArtworkResponse;
import ru.ges2.portrait.dto.EventResponse;
import ru.ges2.portrait.exception.ApiException;
import ru.ges2.portrait.repository.ArtworkRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;

@Service
public class CatalogService {

  private final CulturalEventRepository eventRepository;
  private final ArtworkRepository artworkRepository;

  public CatalogService(
      CulturalEventRepository eventRepository, ArtworkRepository artworkRepository) {
    this.eventRepository = eventRepository;
    this.artworkRepository = artworkRepository;
  }

  @Transactional(readOnly = true)
  public List<EventResponse> listEvents() {
    return eventRepository.findAllByOrderByStartsAtAsc().stream().map(EventResponse::from).toList();
  }

  @Transactional(readOnly = true)
  public EventResponse getEvent(String id) {
    return eventRepository
        .findById(id)
        .map(EventResponse::from)
        .orElseThrow(
            () -> new ApiException(HttpStatus.NOT_FOUND, "not_found", "Event not found: " + id));
  }

  @Transactional(readOnly = true)
  public ArtworkResponse getArtwork(String id) {
    return artworkRepository
        .findById(id)
        .map(ArtworkResponse::from)
        .orElseThrow(
            () -> new ApiException(HttpStatus.NOT_FOUND, "not_found", "Artwork not found: " + id));
  }
}
