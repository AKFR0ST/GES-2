package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import ru.ges2.portrait.domain.TicketStatus;

@Entity
@Table(name = "ticket_records")
public class TicketRecord {

  @Id
  @Column(name = "id", nullable = false)
  private UUID id;

  @Column(name = "source", nullable = false, length = 64)
  private String source;

  @Column(name = "external_ticket_id", nullable = false, length = 128)
  private String externalTicketId;

  @Column(name = "event_id", nullable = false, length = 64)
  private String eventId;

  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 32)
  private TicketStatus status;

  @Column(name = "occurred_at", nullable = false)
  private Instant occurredAt;

  /**
   * Only set when visitor_ref was a pre-verified internal UUID. Never assigned by guessing or
   * matching unknown CRM ids.
   */
  @Column(name = "visitor_id")
  private UUID visitorId;

  protected TicketRecord() {}

  public TicketRecord(
      UUID id,
      String source,
      String externalTicketId,
      String eventId,
      TicketStatus status,
      Instant occurredAt,
      UUID visitorId) {
    this.id = id;
    this.source = source;
    this.externalTicketId = externalTicketId;
    this.eventId = eventId;
    this.status = status;
    this.occurredAt = occurredAt;
    this.visitorId = visitorId;
  }

  public UUID getId() {
    return id;
  }

  public String getSource() {
    return source;
  }

  public String getExternalTicketId() {
    return externalTicketId;
  }

  public String getEventId() {
    return eventId;
  }

  public void setEventId(String eventId) {
    this.eventId = eventId;
  }

  public TicketStatus getStatus() {
    return status;
  }

  public void setStatus(TicketStatus status) {
    this.status = status;
  }

  public Instant getOccurredAt() {
    return occurredAt;
  }

  public void setOccurredAt(Instant occurredAt) {
    this.occurredAt = occurredAt;
  }

  public UUID getVisitorId() {
    return visitorId;
  }

  public void setVisitorId(UUID visitorId) {
    this.visitorId = visitorId;
  }
}
