package ru.ges2.portrait.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import ru.ges2.portrait.config.Ges2Properties;

@Component
public class VisitorCookieService {

  private final Ges2Properties properties;

  public VisitorCookieService(Ges2Properties properties) {
    this.properties = properties;
  }

  public Optional<UUID> readVisitorId(HttpServletRequest request) {
    Cookie[] cookies = request.getCookies();
    if (cookies == null) {
      return Optional.empty();
    }
    String name = properties.getCookie().getName();
    return Arrays.stream(cookies)
        .filter(cookie -> name.equals(cookie.getName()))
        .map(Cookie::getValue)
        .findFirst()
        .flatMap(this::parseUuid);
  }

  public void writeVisitorId(HttpServletResponse response, UUID visitorId) {
    Ges2Properties.Cookie cookie = properties.getCookie();
    ResponseCookie responseCookie =
        ResponseCookie.from(cookie.getName(), visitorId.toString())
            .httpOnly(true)
            .secure(cookie.isSecure())
            .path("/")
            .maxAge(cookie.getMaxAgeSeconds())
            .sameSite(cookie.getSameSite())
            .build();
    response.addHeader(HttpHeaders.SET_COOKIE, responseCookie.toString());
  }

  private Optional<UUID> parseUuid(String value) {
    try {
      return Optional.of(UUID.fromString(value));
    } catch (IllegalArgumentException ex) {
      return Optional.empty();
    }
  }
}
