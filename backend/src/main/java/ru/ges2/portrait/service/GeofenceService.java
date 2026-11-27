package ru.ges2.portrait.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.PresenceVerdict;
import ru.ges2.portrait.exception.ApiException;

/**
 * One-shot Haversine presence check. Accepts coordinates only in memory for the request; never
 * stores or logs raw lat/lon. GPS is not ticket proof.
 */
@Service
public class GeofenceService {

  private static final double EARTH_RADIUS_M = 6_371_000.0;

  private final Ges2Properties properties;

  public GeofenceService(Ges2Properties properties) {
    this.properties = properties;
  }

  public PresenceVerdict evaluate(Double latitude, Double longitude, Double accuracyMeters) {
    validateRanges(latitude, longitude, accuracyMeters);
    double distance =
        haversineMeters(
            latitude,
            longitude,
            properties.getGeofence().getCenterLat(),
            properties.getGeofence().getCenterLon());
    double accuracy = accuracyMeters;
    double radius = properties.getGeofence().getRadiusMeters();

    if (distance + accuracy <= radius) {
      return PresenceVerdict.PROBABLE_INSIDE;
    }
    if (distance - accuracy > radius) {
      return PresenceVerdict.OUTSIDE;
    }
    return PresenceVerdict.UNCERTAIN;
  }

  static void validateRanges(Double latitude, Double longitude, Double accuracyMeters) {
    if (latitude == null || longitude == null || accuracyMeters == null) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "geolocation_required",
          "latitude, longitude, and accuracyMeters are required for a geolocation check-in");
    }
    if (latitude < -90.0 || latitude > 90.0) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "invalid_coordinates", "latitude must be between -90 and 90");
    }
    if (longitude < -180.0 || longitude > 180.0) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "invalid_coordinates", "longitude must be between -180 and 180");
    }
    if (accuracyMeters < 0.0 || accuracyMeters > 50_000.0) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "invalid_accuracy",
          "accuracyMeters must be between 0 and 50000");
    }
  }

  /** Great-circle distance in meters. Pure function for tests. */
  static double haversineMeters(double lat1, double lon1, double lat2, double lon2) {
    double φ1 = Math.toRadians(lat1);
    double φ2 = Math.toRadians(lat2);
    double Δφ = Math.toRadians(lat2 - lat1);
    double Δλ = Math.toRadians(lon2 - lon1);
    double a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2)
            + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_M * c;
  }
}
