package ru.ges2.portrait.domain;

/** Result of a one-shot geofence check. Uncertain never raises visit evidence. */
public enum PresenceVerdict {
  PROBABLE_INSIDE,
  OUTSIDE,
  UNCERTAIN
}
