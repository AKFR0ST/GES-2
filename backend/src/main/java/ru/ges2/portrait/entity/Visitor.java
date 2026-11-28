package ru.ges2.portrait.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import ru.ges2.portrait.domain.VisitorFamiliarity;

@Entity
@Table(name = "visitors")
public class Visitor {

  @Id
  @Column(name = "id", nullable = false)
  private UUID id;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;

  @Column(name = "email", length = 320)
  private String email;

  @Enumerated(EnumType.STRING)
  @Column(name = "familiarity", length = 32)
  private VisitorFamiliarity familiarity;

  @Column(name = "profile_linked_at")
  private Instant profileLinkedAt;

  protected Visitor() {}

  public Visitor(UUID id, Instant createdAt, String email) {
    this.id = id;
    this.createdAt = createdAt;
    this.email = email;
  }

  public UUID getId() {
    return id;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public String getEmail() {
    return email;
  }

  public void setEmail(String email) {
    this.email = email;
  }

  public VisitorFamiliarity getFamiliarity() {
    return familiarity;
  }

  public void setFamiliarity(VisitorFamiliarity familiarity) {
    this.familiarity = familiarity;
  }

  public Instant getProfileLinkedAt() {
    return profileLinkedAt;
  }

  public void setProfileLinkedAt(Instant profileLinkedAt) {
    this.profileLinkedAt = profileLinkedAt;
  }
}
