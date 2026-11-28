package ru.ges2.portrait.domain;

/**
 * Server-derived visitor identity for Stage 13.2.
 *
 * <ul>
 *   <li>{@link #GUEST} — no cookie profile; catalog and empty personal canvas only.
 *   <li>{@link #TEMPORARY} — personalization active via HttpOnly cookie UUID; not linked.
 *   <li>{@link #LINKED} — voluntary profile save (email + personal-data consent + linked timestamp).
 * </ul>
 *
 * <p>LINKED is never inferred from email alone (legacy contacts without link stay TEMPORARY).
 */
public enum VisitorIdentityStatus {
  GUEST,
  TEMPORARY,
  LINKED
}
