package ru.ges2.portrait.domain;

import java.util.EnumSet;
import java.util.Set;

public enum ActivityType {
  PURPOSE_SELECTED,
  ROUTE_SELECTED,
  EVENT_VIEWED,
  EVENT_FAVORITED,
  EVENT_UNFAVORITED,
  EVENT_REGISTERED,
  EVENT_PURCHASE_INTENT,
  ARTWORK_VIEWED,
  ARTWORK_SCANNED,
  PORTRAIT_SHARED,
  /** Server/ticket side only — never accepted from the client API. */
  EVENT_ATTENDED;

  private static final Set<ActivityType> CLIENT_ALLOWED =
      EnumSet.of(
          PURPOSE_SELECTED,
          ROUTE_SELECTED,
          EVENT_VIEWED,
          EVENT_FAVORITED,
          EVENT_UNFAVORITED,
          EVENT_REGISTERED,
          EVENT_PURCHASE_INTENT,
          ARTWORK_VIEWED,
          ARTWORK_SCANNED,
          PORTRAIT_SHARED);

  public boolean isClientAllowed() {
    return CLIENT_ALLOWED.contains(this);
  }
}
