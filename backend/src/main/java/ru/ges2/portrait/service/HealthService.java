package ru.ges2.portrait.service;

import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class HealthService {

  public Map<String, String> status() {
    return Map.of("status", "UP");
  }
}
