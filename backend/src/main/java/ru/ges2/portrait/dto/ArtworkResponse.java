package ru.ges2.portrait.dto;

import java.util.List;
import ru.ges2.portrait.entity.Artwork;

public record ArtworkResponse(
    String id,
    String title,
    String description,
    String category,
    String zone,
    List<String> tags) {

  public static ArtworkResponse from(Artwork artwork) {
    return new ArtworkResponse(
        artwork.getId(),
        artwork.getTitle(),
        artwork.getDescription(),
        artwork.getCategory(),
        artwork.getZone(),
        List.copyOf(artwork.getTags()));
  }
}
