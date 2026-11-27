package ru.ges2.portrait.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/**
 * Voluntary CRM contact update. Email is unverified; marketing consent defaults off unless
 * explicitly granted. Pass {@code clearContact=true} to remove email (and revoke marketing).
 */
public record UpdateContactRequest(
    @Email @Size(max = 320) String email,
    Boolean marketingConsent,
    Boolean clearContact) {}
