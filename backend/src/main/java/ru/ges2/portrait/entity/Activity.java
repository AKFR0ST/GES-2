package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import ru.ges2.portrait.domain.ActivitySource;
import ru.ges2.portrait.domain.ActivityType;

@Entity
@Table(name = "activities")
public class Activity {

  @Id
  @Column(name = "id", nullable = false)
  private UUID id;

  @Column(name = "visitor_id", nullable = false)
  private UUID visitorId;

  /** Stage 5 visits FK will attach later; nullable placeholder only. */
  @Column(name = "visit_id")
  private UUID visitId;

  @Enumerated(EnumType.STRING)
  @Column(name = "type", nullable = false, length = 64)
  private ActivityType type;

  @Enumerated(EnumType.STRING)
  @Column(name = "source", nullable = false, length = 32)
  private ActivitySource source;

  @Column(name = "target_id", length = 64)
  private String targetId;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "properties", nullable = false)
  private Map<String, Object> properties = new LinkedHashMap<>();

  @Column(name = "occurred_at", nullable = false)
  private Instant occurredAt;

  protected Activity() {}

  public Activity(
      UUID id,
      UUID visitorId,
      ActivityType type,
      ActivitySource source,
      String targetId,
      Map<String, Object> properties,
      Instant occurredAt) {
    this.id = id;
    this.visitorId = visitorId;
    this.type = type;
    this.source = source;
    this.targetId = targetId;
    this.properties = properties != null ? new LinkedHashMap<>(properties) : new LinkedHashMap<>();
    this.occurredAt = occurredAt;
  }

  public UUID getId() {
    return id;
  }

  public UUID getVisitorId() {
    return visitorId;
  }

  public UUID getVisitId() {
    return visitId;
  }

  public void setVisitId(UUID visitId) {
    this.visitId = visitId;
  }

  public ActivityType getType() {
    return type;
  }

  public ActivitySource getSource() {
    return source;
  }

  public String getTargetId() {
    return targetId;
  }

  public Map<String, Object> getProperties() {
    return properties;
  }

  public Instant getOccurredAt() {
    return occurredAt;
  }
}
