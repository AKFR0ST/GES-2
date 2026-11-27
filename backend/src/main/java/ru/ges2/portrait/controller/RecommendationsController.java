package ru.ges2.portrait.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.analytics.RecommendationsResponse;
import ru.ges2.portrait.service.analytics.RecommendationService;

@RestController
@RequestMapping("/api/recommendations")
public class RecommendationsController {

  private final RecommendationService recommendationService;

  public RecommendationsController(RecommendationService recommendationService) {
    this.recommendationService = recommendationService;
  }

  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  public RecommendationsResponse recommendations() {
    return recommendationService.recommend();
  }
}
