package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "artworks")
public class Artwork {

  @Id
  @Column(name = "id", nullable = false, length = 64)
  private String id;

  @Column(name = "title", nullable = false, length = 256)
  private String title;

  @Column(name = "description", nullable = false, length = 4000)
  private String description;

  @Column(name = "category", nullable = false, length = 64)
  private String category;

  @Column(name = "zone", nullable = false, length = 64)
  private String zone;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "tags", nullable = false)
  private List<String> tags = new ArrayList<>();

  protected Artwork() {}

  public Artwork(
      String id,
      String title,
      String description,
      String category,
      String zone,
      List<String> tags) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.category = category;
    this.zone = zone;
    this.tags = tags != null ? new ArrayList<>(tags) : new ArrayList<>();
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

  public String getCategory() {
    return category;
  }

  public String getZone() {
    return zone;
  }

  public List<String> getTags() {
    return tags;
  }
}
