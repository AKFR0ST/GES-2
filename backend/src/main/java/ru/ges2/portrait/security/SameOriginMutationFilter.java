package ru.ges2.portrait.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * CSRF alternative for cookie-authenticated mutations: require same-origin Origin or Referer.
 * Safe methods and admin Basic-auth paths are left alone.
 */
@Component
public class SameOriginMutationFilter extends OncePerRequestFilter {

  private static final Set<String> PROTECTED_PREFIXES =
      Set.of("/api/visitor", "/api/consents", "/api/activities", "/api/visits");

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    if (isProtectedMutation(request) && !isSameOrigin(request)) {
      response.setStatus(HttpServletResponse.SC_FORBIDDEN);
      response.setContentType(MediaType.APPLICATION_JSON_VALUE);
      response
          .getWriter()
          .write("{\"error\":\"forbidden\",\"message\":\"Same-origin check failed\"}");
      return;
    }
    filterChain.doFilter(request, response);
  }

  private boolean isProtectedMutation(HttpServletRequest request) {
    if (HttpMethod.GET.matches(request.getMethod())
        || HttpMethod.HEAD.matches(request.getMethod())
        || HttpMethod.OPTIONS.matches(request.getMethod())) {
      return false;
    }
    String path = request.getRequestURI();
    return PROTECTED_PREFIXES.stream().anyMatch(path::startsWith);
  }

  private boolean isSameOrigin(HttpServletRequest request) {
    String origin = request.getHeader("Origin");
    if (origin != null && !origin.isBlank()) {
      return hostsMatch(origin, request);
    }
    String referer = request.getHeader("Referer");
    if (referer != null && !referer.isBlank()) {
      return hostsMatch(referer, request);
    }
    // Non-browser clients (tests, curl without Origin) — allow when no Origin/Referer.
    return true;
  }

  private boolean hostsMatch(String absoluteUrl, HttpServletRequest request) {
    try {
      URI uri = URI.create(absoluteUrl);
      String requestHost = normalizeLoopback(request.getServerName());
      String urlHost = normalizeLoopback(uri.getHost() == null ? "" : uri.getHost());
      return requestHost.equals(urlHost);
    } catch (IllegalArgumentException ex) {
      return false;
    }
  }

  /** Local Vite/proxy often mixes localhost vs 127.0.0.1 — treat as the same host. */
  private static String normalizeLoopback(String host) {
    String h = host.toLowerCase(Locale.ROOT);
    if ("localhost".equals(h) || "127.0.0.1".equals(h) || "[::1]".equals(h) || "::1".equals(h)) {
      return "loopback";
    }
    return h;
  }
}
