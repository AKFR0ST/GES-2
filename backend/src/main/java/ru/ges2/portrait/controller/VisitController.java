package ru.ges2.portrait.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.CheckInRequest;
import ru.ges2.portrait.dto.CheckOutRequest;
import ru.ges2.portrait.dto.VisitResponse;
import ru.ges2.portrait.security.VisitorCookieService;
import ru.ges2.portrait.service.VisitService;

@RestController
@RequestMapping("/api/visits")
public class VisitController {

  private final VisitService visitService;
  private final VisitorCookieService cookieService;

  public VisitController(VisitService visitService, VisitorCookieService cookieService) {
    this.visitService = visitService;
    this.cookieService = cookieService;
  }

  @PostMapping("/check-in")
  public ResponseEntity<VisitResponse> checkIn(
      @RequestBody(required = false) CheckInRequest request, HttpServletRequest httpRequest) {
    Optional<UUID> visitorId = cookieService.readVisitorId(httpRequest);
    CheckInRequest bodyReq =
        request == null
            ? new CheckInRequest(null, null, null, null, null, null)
            : request;
    VisitResponse body = visitService.checkIn(visitorId, bodyReq);
    return ResponseEntity.status(body.created() ? HttpStatus.CREATED : HttpStatus.OK).body(body);
  }

  /**
   * Jury demo presence simulation. No client coordinates; gated by demo profile + server flag.
   * Same-origin protected like other visit mutations.
   */
  @PostMapping("/demo-check-in")
  public ResponseEntity<VisitResponse> demoCheckIn(
      @RequestBody(required = false) CheckInRequest request, HttpServletRequest httpRequest) {
    Optional<UUID> visitorId = cookieService.readVisitorId(httpRequest);
    CheckInRequest bodyReq =
        request == null
            ? new CheckInRequest(null, null, null, null, null, null)
            : request;
    VisitResponse body = visitService.demoCheckIn(visitorId, bodyReq);
    return ResponseEntity.status(body.created() ? HttpStatus.CREATED : HttpStatus.OK).body(body);
  }

  @PostMapping("/check-out")
  public ResponseEntity<VisitResponse> checkOut(
      @RequestBody(required = false) CheckOutRequest request, HttpServletRequest httpRequest) {
    Optional<UUID> visitorId = cookieService.readVisitorId(httpRequest);
    VisitResponse body =
        visitService.checkOut(visitorId, request == null ? new CheckOutRequest(null) : request);
    return ResponseEntity.ok(body);
  }
}
