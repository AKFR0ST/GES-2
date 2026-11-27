package ru.ges2.portrait.controller;

import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.EventResponse;
import ru.ges2.portrait.service.CatalogService;

@RestController
@RequestMapping("/api/events")
public class EventController {

  private final CatalogService catalogService;

  public EventController(CatalogService catalogService) {
    this.catalogService = catalogService;
  }

  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  public List<EventResponse> list() {
    return catalogService.listEvents();
  }

  @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
  public EventResponse get(@PathVariable String id) {
    return catalogService.getEvent(id);
  }
}
