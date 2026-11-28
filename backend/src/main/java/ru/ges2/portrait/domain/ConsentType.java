package ru.ges2.portrait.domain;

/**
 * Consent channels are independent. {@link #PERSONAL_DATA} covers voluntary contact/profile
 * storage — never auto-grant {@link #MARKETING}.
 */
public enum ConsentType {
  PERSONALIZATION,
  GEOLOCATION,
  MARKETING,
  /** Processing of contact/personal data for a linked browser-bound profile (not marketing). */
  PERSONAL_DATA
}
