package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import ru.ges2.portrait.domain.ConsentType;

@Entity
@Table(name = "consents")
public class Consent {

  @Id
  @Column(name = "id", nullable = false)
  private UUID id;

  @Column(name = "visitor_id", nullable = false)
  private UUID visitorId;

  @Enumerated(EnumType.STRING)
  @Column(name = "type", nullable = false, length = 32)
  private ConsentType type;

  @Column(name = "granted", nullable = false)
  private boolean granted;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  protected Consent() {}

  public Consent(UUID id, UUID visitorId, ConsentType type, boolean granted, Instant updatedAt) {
    this.id = id;
    this.visitorId = visitorId;
    this.type = type;
    this.granted = granted;
    this.updatedAt = updatedAt;
  }

  public UUID getId() {
    return id;
  }

  public UUID getVisitorId() {
    return visitorId;
  }

  public ConsentType getType() {
    return type;
  }

  public boolean isGranted() {
    return granted;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public void setGranted(boolean granted) {
    this.granted = granted;
  }

  public void setUpdatedAt(Instant updatedAt) {
    this.updatedAt = updatedAt;
  }
}
