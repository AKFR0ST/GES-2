package ru.ges2.portrait.domain;

/**
 * External ticket lifecycle. Registration / purchase alone do not prove physical attendance;
 * only VALIDATED with a trusted visitor link may create an observed visit.
 */
public enum TicketStatus {
  REGISTERED(1),
  PURCHASED(2),
  VALIDATED(3),
  CANCELLED(0);

  private final int progression;

  TicketStatus(int progression) {
    this.progression = progression;
  }

  /** Non-cancel statuses: higher means further along the pipeline. */
  public int progression() {
    return progression;
  }

  public boolean isAttendanceSignal() {
    return this == VALIDATED;
  }
}
