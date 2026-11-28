package ru.ges2.portrait.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ru.ges2.portrait.domain.VisitorFamiliarity;

/**
 * Voluntary TEMPORARY → LINKED profile save. Cookie-bound; never accepts visitorId. Personal-data
 * consent must be explicitly true — MARKETING is not implied.
 */
public record LinkProfileRequest(
    @NotBlank @Email @Size(max = 320) String email,
    @NotNull VisitorFamiliarity familiarity,
    @NotNull Boolean personalDataConsent) {

  @AssertTrue(message = "personalDataConsent must be true to link a profile")
  public boolean isPersonalDataConsentGranted() {
    return Boolean.TRUE.equals(personalDataConsent);
  }
}
