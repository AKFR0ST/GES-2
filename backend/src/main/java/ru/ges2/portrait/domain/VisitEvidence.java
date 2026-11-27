package ru.ges2.portrait.domain;

/**
 * Strength of presence evidence for an observed visit. Stronger signals may raise evidence;
 * weaker repeat signals must never lower it.
 */
public enum VisitEvidence {
  SELF_REPORTED(1),
  PROBABLE_PRESENCE(2),
  TICKET_VALIDATED(3);

  private final int rank;

  VisitEvidence(int rank) {
    this.rank = rank;
  }

  public int rank() {
    return rank;
  }

  public boolean strongerThan(VisitEvidence other) {
    return other == null || this.rank > other.rank;
  }
}
