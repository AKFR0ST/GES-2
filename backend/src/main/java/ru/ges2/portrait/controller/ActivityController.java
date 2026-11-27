package ru.ges2.portrait.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.ActivityResponse;
import ru.ges2.portrait.dto.RecordActivityRequest;
import ru.ges2.portrait.security.VisitorCookieService;
import ru.ges2.portrait.service.ActivityService;

@RestController
@RequestMapping("/api/activities")
public class ActivityController {

  private final ActivityService activityService;
  private final VisitorCookieService visitorCookieService;

  public ActivityController(
      ActivityService activityService, VisitorCookieService visitorCookieService) {
    this.activityService = activityService;
    this.visitorCookieService = visitorCookieService;
  }

  @PostMapping(
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  public ResponseEntity<ActivityResponse> record(
      @Valid @RequestBody RecordActivityRequest request, HttpServletRequest httpRequest) {
    ActivityResponse response =
        activityService.record(visitorCookieService.readVisitorId(httpRequest), request);
    HttpStatus status = response.duplicate() ? HttpStatus.OK : HttpStatus.CREATED;
    return ResponseEntity.status(status).body(response);
  }
}
