package ru.ges2.portrait.domain;

import java.util.Locale;

/**
 * Primary visit-linked goal / JTBD segment. Empty purpose → {@link #UNKNOWN}. Family composition is
 * not a goal. Temporary demo vocabulary until case-owner data replaces it.
 */
public enum VisitGoal {
  ART,
  LEISURE,
  WORK,
  SOCIAL,
  EVENT,
  OTHER,
  UNKNOWN;

  public static VisitGoal fromPurpose(String purpose) {
    if (purpose == null || purpose.isBlank()) {
      return UNKNOWN;
    }
    try {
      VisitGoal goal = VisitGoal.valueOf(purpose.trim().toUpperCase(Locale.ROOT));
      return goal == UNKNOWN ? UNKNOWN : goal;
    } catch (IllegalArgumentException ex) {
      return OTHER;
    }
  }
}
