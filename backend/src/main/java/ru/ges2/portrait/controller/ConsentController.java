package ru.ges2.portrait.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.ConsentUpdateRequest;
import ru.ges2.portrait.dto.VisitorResponse;
import ru.ges2.portrait.security.VisitorCookieService;
import ru.ges2.portrait.service.ConsentService;

@RestController
@RequestMapping("/api/consents")
public class ConsentController {

  private final ConsentService consentService;
  private final VisitorCookieService visitorCookieService;

  public ConsentController(
      ConsentService consentService, VisitorCookieService visitorCookieService) {
    this.consentService = consentService;
    this.visitorCookieService = visitorCookieService;
  }

  @PostMapping(
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  public VisitorResponse update(
      @Valid @RequestBody ConsentUpdateRequest request, HttpServletRequest httpRequest) {
    return consentService.update(visitorCookieService.readVisitorId(httpRequest), request);
  }
}
