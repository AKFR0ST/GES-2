package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import ru.ges2.portrait.domain.EventCategory;

@Entity
@Table(name = "cultural_events")
public class CulturalEvent {

  @Id
  @Column(name = "id", nullable = false, length = 64)
  private String id;

  @Column(name = "title", nullable = false, length = 256)
  private String title;

  @Column(name = "description", nullable = false, length = 4000)
  private String description;

  @Enumerated(EnumType.STRING)
  @Column(name = "category", nullable = false, length = 32)
  private EventCategory category;

  @Column(name = "starts_at", nullable = false)
  private Instant startsAt;

  @Column(name = "price", precision = 12, scale = 2)
  private BigDecimal price;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "tags", nullable = false)
  private List<String> tags = new ArrayList<>();

  @Column(name = "location", nullable = false, length = 256)
  private String location;

  @Column(name = "registration_url", length = 512)
  private String registrationUrl;

  protected CulturalEvent() {}

  public CulturalEvent(
      String id,
      String title,
      String description,
      EventCategory category,
      Instant startsAt,
      BigDecimal price,
      List<String> tags,
      String location,
      String registrationUrl) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.category = category;
    this.startsAt = startsAt;
    this.price = price;
    this.tags = tags != null ? new ArrayList<>(tags) : new ArrayList<>();
    this.location = location;
    this.registrationUrl = registrationUrl;
  }

  public String getId() {
    return id;
  }

  public String getTitle() {
    return title;
  }

  public String getDescription() {
    return description;
  }

  public EventCategory getCategory() {
    return category;
  }

  public Instant getStartsAt() {
    return startsAt;
  }

  public BigDecimal getPrice() {
    return price;
  }

  public List<String> getTags() {
    return tags;
  }

  public String getLocation() {
    return location;
  }

  public String getRegistrationUrl() {
    return registrationUrl;
  }
}
