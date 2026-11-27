package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.dto.ActivateVisitorRequest;
import ru.ges2.portrait.dto.UpdateContactRequest;
import ru.ges2.portrait.dto.VisitorResponse;
import ru.ges2.portrait.entity.Consent;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.exception.ApiException;
import ru.ges2.portrait.repository.ConsentRepository;
import ru.ges2.portrait.repository.VisitorRepository;

@Service
public class VisitorService {

  private final VisitorRepository visitorRepository;
  private final ConsentRepository consentRepository;
  private final Clock clock;

  public VisitorService(
      VisitorRepository visitorRepository, ConsentRepository consentRepository, Clock clock) {
    this.visitorRepository = visitorRepository;
    this.consentRepository = consentRepository;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public VisitorResponse getCurrent(Optional<UUID> cookieVisitorId) {
    if (cookieVisitorId.isEmpty()) {
      return VisitorResponse.guest();
    }
    return visitorRepository
        .findById(cookieVisitorId.get())
        .map(this::toResponse)
        .orElseGet(VisitorResponse::guest);
  }

  @Transactional
  public VisitorResponse activate(ActivateVisitorRequest request) {
    Instant now = clock.instant();
    UUID id = UUID.randomUUID();
    String email =
        request != null && request.email() != null && !request.email().isBlank()
            ? request.email().trim()
            : null;
    Visitor visitor = visitorRepository.save(new Visitor(id, now, email));

    for (ConsentType type : ConsentType.values()) {
      boolean granted = type == ConsentType.PERSONALIZATION;
      consentRepository.save(new Consent(UUID.randomUUID(), id, type, granted, now));
    }
    return toResponse(visitor);
  }

  @Transactional(readOnly = true)
  public Visitor requireVisitor(Optional<UUID> cookieVisitorId) {
    UUID id =
        cookieVisitorId.orElseThrow(
            () ->
                new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "visitor_required",
                    "Activate a visitor profile first"));
    return visitorRepository
        .findById(id)
        .orElseThrow(
            () ->
                new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "visitor_required",
                    "Unknown or expired visitor cookie"));
  }

  @Transactional(readOnly = true)
  public boolean hasGranted(UUID visitorId, ConsentType type) {
    return consentRepository
        .findByVisitorIdAndType(visitorId, type)
        .map(Consent::isGranted)
        .orElse(false);
  }

  /**
   * Atomic voluntary email + MARKETING consent update. Does not create a new profile or change the
   * portrait seed. Email is stored unverified; no mail is sent.
   */
  @Transactional
  public VisitorResponse updateContact(Optional<UUID> cookieVisitorId, UpdateContactRequest request) {
    Visitor visitor = requireVisitor(cookieVisitorId);
    Instant now = clock.instant();
    boolean clear = request != null && Boolean.TRUE.equals(request.clearContact());

    if (clear) {
      visitor.setEmail(null);
      visitorRepository.save(visitor);
      upsertConsent(visitor.getId(), ConsentType.MARKETING, false, now);
      return toResponse(visitor);
    }

    if (request == null) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "validation_error", "Contact payload is required");
    }

    String email =
        request.email() != null && !request.email().isBlank() ? request.email().trim() : null;
    if (email == null) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "validation_error",
          "email is required unless clearContact=true");
    }
    visitor.setEmail(email);
    visitorRepository.save(visitor);

    boolean marketing = Boolean.TRUE.equals(request.marketingConsent());
    upsertConsent(visitor.getId(), ConsentType.MARKETING, marketing, now);
    return toResponse(visitor);
  }

  private void upsertConsent(UUID visitorId, ConsentType type, boolean granted, Instant now) {
    Consent consent =
        consentRepository
            .findByVisitorIdAndType(visitorId, type)
            .orElseGet(() -> new Consent(UUID.randomUUID(), visitorId, type, false, now));
    consent.setGranted(granted);
    consent.setUpdatedAt(now);
    consentRepository.save(consent);
  }

  private VisitorResponse toResponse(Visitor visitor) {
    Map<String, Boolean> consents = new LinkedHashMap<>();
    EnumMap<ConsentType, Boolean> defaults = new EnumMap<>(ConsentType.class);
    for (ConsentType type : ConsentType.values()) {
      defaults.put(type, false);
    }
    for (Consent consent : consentRepository.findByVisitorId(visitor.getId())) {
      defaults.put(consent.getType(), consent.isGranted());
    }
    defaults.forEach((type, granted) -> consents.put(type.name(), granted));
    return new VisitorResponse(
        true, visitor.getId(), visitor.getCreatedAt(), visitor.getEmail(), consents);
  }
}
