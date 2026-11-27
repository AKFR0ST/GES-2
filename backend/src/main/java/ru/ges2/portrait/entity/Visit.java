package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import ru.ges2.portrait.domain.VisitEvidence;

@Entity
@Table(name = "visits")
public class Visit {

  @Id
  @Column(name = "id", nullable = false)
  private UUID id;

  @Column(name = "visitor_id", nullable = false)
  private UUID visitorId;

  /** Moscow calendar date of the observed visit (stored as date, interpreted in Europe/Moscow). */
  @Column(name = "visit_date", nullable = false)
  private LocalDate visitDate;

  @Column(name = "started_at", nullable = false)
  private Instant startedAt;

  @Column(name = "ended_at")
  private Instant endedAt;

  @Column(name = "purpose", length = 64)
  private String purpose;

  @Enumerated(EnumType.STRING)
  @Column(name = "evidence", nullable = false, length = 32)
  private VisitEvidence evidence;

  protected Visit() {}

  public Visit(
      UUID id,
      UUID visitorId,
      LocalDate visitDate,
      Instant startedAt,
      VisitEvidence evidence) {
    this.id = id;
    this.visitorId = visitorId;
    this.visitDate = visitDate;
    this.startedAt = startedAt;
    this.evidence = evidence;
  }

  public UUID getId() {
    return id;
  }

  public UUID getVisitorId() {
    return visitorId;
  }

  public LocalDate getVisitDate() {
    return visitDate;
  }

  public Instant getStartedAt() {
    return startedAt;
  }

  public Instant getEndedAt() {
    return endedAt;
  }

  public void setEndedAt(Instant endedAt) {
    this.endedAt = endedAt;
  }

  public String getPurpose() {
    return purpose;
  }

  public void setPurpose(String purpose) {
    this.purpose = purpose;
  }

  public VisitEvidence getEvidence() {
    return evidence;
  }

  public void setEvidence(VisitEvidence evidence) {
    this.evidence = evidence;
  }
}
