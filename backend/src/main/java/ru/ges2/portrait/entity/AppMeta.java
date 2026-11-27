package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Scaffold-only entity so JPA has a validated schema mapping in Stage 1. No business logic.
 */
@Entity
@Table(name = "app_meta")
public class AppMeta {

  @Id
  @Column(name = "meta_key", nullable = false, length = 64)
  private String metaKey;

  @Column(name = "meta_value", nullable = false, length = 256)
  private String metaValue;

  protected AppMeta() {}

  public AppMeta(String metaKey, String metaValue) {
    this.metaKey = metaKey;
    this.metaValue = metaValue;
  }

  public String getMetaKey() {
    return metaKey;
  }

  public String getMetaValue() {
    return metaValue;
  }

  public void setMetaValue(String metaValue) {
    this.metaValue = metaValue;
  }
}
