package ru.ges2.portrait.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.ActivateVisitorRequest;
import ru.ges2.portrait.dto.LinkProfileRequest;
import ru.ges2.portrait.dto.UpdateContactRequest;
import ru.ges2.portrait.dto.VisitorHistoryResponse;
import ru.ges2.portrait.dto.VisitorRecommendationsResponse;
import ru.ges2.portrait.dto.VisitorResponse;
import ru.ges2.portrait.dto.VisitorStatsResponse;
import ru.ges2.portrait.security.VisitorCookieService;
import ru.ges2.portrait.service.VisitorHistoryService;
import ru.ges2.portrait.service.VisitorRecommendationService;
import ru.ges2.portrait.service.VisitorService;
import ru.ges2.portrait.service.VisitorStatsService;

@RestController
@RequestMapping("/api/visitor")
public class VisitorController {

  private final VisitorService visitorService;
  private final VisitorStatsService visitorStatsService;
  private final VisitorHistoryService visitorHistoryService;
  private final VisitorRecommendationService visitorRecommendationService;
  private final VisitorCookieService visitorCookieService;

  public VisitorController(
      VisitorService visitorService,
      VisitorStatsService visitorStatsService,
      VisitorHistoryService visitorHistoryService,
      VisitorRecommendationService visitorRecommendationService,
      VisitorCookieService visitorCookieService) {
    this.visitorService = visitorService;
    this.visitorStatsService = visitorStatsService;
    this.visitorHistoryService = visitorHistoryService;
    this.visitorRecommendationService = visitorRecommendationService;
    this.visitorCookieService = visitorCookieService;
  }

  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorResponse getVisitor(HttpServletRequest request) {
    // GET must not create a profile.
    return visitorService.getCurrent(visitorCookieService.readVisitorId(request));
  }

  @PostMapping(
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  public ResponseEntity<VisitorResponse> activate(
      @Valid @RequestBody(required = false) ActivateVisitorRequest body,
      HttpServletRequest request,
      HttpServletResponse response) {
    Optional<UUID> existing = visitorCookieService.readVisitorId(request);
    if (existing.isPresent()) {
      VisitorResponse current = visitorService.getCurrent(existing);
      if (current.activated()) {
        return ResponseEntity.ok(current);
      }
    }
    ActivateVisitorRequest requestBody = body == null ? new ActivateVisitorRequest(null) : body;
    VisitorResponse created = visitorService.activate(requestBody);
    visitorCookieService.writeVisitorId(response, created.id());
    return ResponseEntity.status(HttpStatus.CREATED).body(created);
  }

  @PutMapping(
      value = "/contact",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorResponse updateContact(
      @Valid @RequestBody UpdateContactRequest body, HttpServletRequest request) {
    return visitorService.updateContact(visitorCookieService.readVisitorId(request), body);
  }

  @PostMapping(
      value = "/link-profile",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorResponse linkProfile(
      @Valid @RequestBody LinkProfileRequest body, HttpServletRequest request) {
    return visitorService.linkProfile(visitorCookieService.readVisitorId(request), body);
  }

  @GetMapping(value = "/stats", produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorStatsResponse stats(HttpServletRequest request) {
    return visitorStatsService.stats(visitorCookieService.readVisitorId(request));
  }

  @GetMapping(value = "/history", produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorHistoryResponse history(HttpServletRequest request) {
    return visitorHistoryService.history(visitorCookieService.readVisitorId(request));
  }

  @GetMapping(value = "/recommendations", produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorRecommendationsResponse recommendations(HttpServletRequest request) {
    return visitorRecommendationService.recommend(visitorCookieService.readVisitorId(request));
  }
}
