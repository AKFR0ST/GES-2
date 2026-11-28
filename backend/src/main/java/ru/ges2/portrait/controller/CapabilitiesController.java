package ru.ges2.portrait.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.ges2.portrait.dto.CapabilitiesResponse;
import ru.ges2.portrait.service.DemoCheckInGate;

@RestController
@RequestMapping("/api")
public class CapabilitiesController {

  private final DemoCheckInGate demoCheckInGate;

  public CapabilitiesController(DemoCheckInGate demoCheckInGate) {
    this.demoCheckInGate = demoCheckInGate;
  }

  @GetMapping(value = "/capabilities", produces = MediaType.APPLICATION_JSON_VALUE)
  public CapabilitiesResponse capabilities() {
    return new CapabilitiesResponse(demoCheckInGate.isAvailable());
  }
}
