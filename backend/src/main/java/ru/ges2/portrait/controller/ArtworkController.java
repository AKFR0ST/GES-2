package ru.ges2.portrait.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.ArtworkResponse;
import ru.ges2.portrait.service.CatalogService;

@RestController
@RequestMapping("/api/artworks")
public class ArtworkController {

  private final CatalogService catalogService;

  public ArtworkController(CatalogService catalogService) {
    this.catalogService = catalogService;
  }

  @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
  public ArtworkResponse get(@PathVariable String id) {
    return catalogService.getArtwork(id);
  }
}
