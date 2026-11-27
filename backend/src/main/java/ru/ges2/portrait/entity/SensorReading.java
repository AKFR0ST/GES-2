package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "sensor_readings")
public class SensorReading {

  @Id
  @Column(name = "id", nullable = false)
  private UUID id;

  @Column(name = "source", nullable = false, length = 64)
  private String source;

  /** External interval key (or sensor interval id). Unique with source — re-import upserts. */
  @Column(name = "external_id", nullable = false, length = 128)
  private String externalId;

  @Column(name = "interval_start", nullable = false)
  private Instant intervalStart;

  @Column(name = "interval_end", nullable = false)
  private Instant intervalEnd;

  @Column(name = "entrances", nullable = false)
  private int entrances;

  @Column(name = "exits", nullable = false)
  private int exits;

  protected SensorReading() {}

  public SensorReading(
      UUID id,
      String source,
      String externalId,
      Instant intervalStart,
      Instant intervalEnd,
      int entrances,
      int exits) {
    this.id = id;
    this.source = source;
    this.externalId = externalId;
    this.intervalStart = intervalStart;
    this.intervalEnd = intervalEnd;
    this.entrances = entrances;
    this.exits = exits;
  }

  public UUID getId() {
    return id;
  }

  public String getSource() {
    return source;
  }

  public String getExternalId() {
    return externalId;
  }

  public Instant getIntervalStart() {
    return intervalStart;
  }

  public void setIntervalStart(Instant intervalStart) {
    this.intervalStart = intervalStart;
  }

  public Instant getIntervalEnd() {
    return intervalEnd;
  }

  public void setIntervalEnd(Instant intervalEnd) {
    this.intervalEnd = intervalEnd;
  }

  public int getEntrances() {
    return entrances;
  }

  public void setEntrances(int entrances) {
    this.entrances = entrances;
  }

  public int getExits() {
    return exits;
  }

  public void setExits(int exits) {
    this.exits = exits;
  }
}
