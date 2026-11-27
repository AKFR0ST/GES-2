package ru.ges2.portrait.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.CanvasAggregateResponse;
import ru.ges2.portrait.service.CanvasAggregateService;

@RestController
@RequestMapping("/api/canvas")
public class CanvasController {

  private final CanvasAggregateService canvasAggregateService;

  public CanvasController(CanvasAggregateService canvasAggregateService) {
    this.canvasAggregateService = canvasAggregateService;
  }

  /**
   * Public aggregates for the collective canvas. Defaults to today in Europe/Moscow. Never returns
   * visitor ids, emails, profile lists, or per-event timestamps.
   */
  @GetMapping
  public CanvasAggregateResponse canvas(@RequestParam(required = false) String date) {
    return canvasAggregateService.aggregate(date);
  }
}
