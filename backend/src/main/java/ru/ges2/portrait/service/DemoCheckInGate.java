package ru.ges2.portrait.service;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import ru.ges2.portrait.config.Ges2Properties;

/**
 * Demo check-in is available only when BOTH the {@code demo} Spring profile is active and {@code
 * ges2.demo-checkin.enabled} / {@code GES2_DEMO_CHECKIN_ENABLED} is true. Frontend flags alone
 * cannot unlock the endpoint.
 */
@Component
public class DemoCheckInGate {

  private final Environment environment;
  private final Ges2Properties properties;

  public DemoCheckInGate(Environment environment, Ges2Properties properties) {
    this.environment = environment;
    this.properties = properties;
  }

  public boolean isAvailable() {
    return environment.matchesProfiles("demo") && properties.getDemoCheckin().isEnabled();
  }
}
