package ru.ges2.portrait.service;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.dto.ConsentUpdateRequest;
import ru.ges2.portrait.dto.VisitorResponse;
import ru.ges2.portrait.entity.Consent;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.ConsentRepository;

/**
 * Consent updates. On PERSONALIZATION revoke: delete the visitor's activity trail and stop further
 * personal recording/use until personalization is granted again. The visitor row and cookie remain
 * so the guest can re-opt-in without a new profile. GEOLOCATION, MARKETING, and PERSONAL_DATA are
 * independent. Revoking PERSONAL_DATA clears linked contact fields but keeps the UUID/seed.
 */
@Service
public class ConsentService {

  private final VisitorService visitorService;
  private final ConsentRepository consentRepository;
  private final ActivityRepository activityRepository;
  private final Clock clock;

  public ConsentService(
      VisitorService visitorService,
      ConsentRepository consentRepository,
      ActivityRepository activityRepository,
      Clock clock) {
    this.visitorService = visitorService;
    this.consentRepository = consentRepository;
    this.activityRepository = activityRepository;
    this.clock = clock;
  }

  @Transactional
  public VisitorResponse update(Optional<UUID> cookieVisitorId, ConsentUpdateRequest request) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    Instant now = clock.instant();
    Consent consent =
        consentRepository
            .findByVisitorIdAndType(visitor.getId(), request.type())
            .orElseGet(
                () ->
                    new Consent(
                        UUID.randomUUID(), visitor.getId(), request.type(), false, now));

    boolean wasGranted = consent.isGranted();
    consent.setGranted(Boolean.TRUE.equals(request.granted()));
    consent.setUpdatedAt(now);
    consentRepository.save(consent);

    if (request.type() == ConsentType.PERSONALIZATION
        && wasGranted
        && !consent.isGranted()) {
      // Documented cleanup: wipe personal trail; stats become empty until new actions after re-grant.
      activityRepository.deleteByVisitorId(visitor.getId());
    }

    if (request.type() == ConsentType.PERSONAL_DATA
        && wasGranted
        && !consent.isGranted()) {
      // Unlink contact while preserving UUID / portrait seed / activity history.
      visitor.setEmail(null);
      visitor.setFamiliarity(null);
      visitor.setProfileLinkedAt(null);
    }

    return visitorService.getCurrent(Optional.of(visitor.getId()));
  }
}
