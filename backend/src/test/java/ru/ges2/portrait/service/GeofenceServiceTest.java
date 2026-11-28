package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.PresenceVerdict;
import ru.ges2.portrait.exception.ApiException;

class GeofenceServiceTest {

  private GeofenceService service;
  private Ges2Properties properties;

  @BeforeEach
  void setUp() {
    properties = new Ges2Properties();
    properties.getGeofence().setCenterLat(55.7427);
    properties.getGeofence().setCenterLon(37.6114);
    properties.getGeofence().setRadiusMeters(180);
    service = new GeofenceService(properties);
  }

  @Test
  void centerWithTightAccuracyIsProbableInside() {
    assertThat(service.evaluate(55.7427, 37.6114, 10.0))
        .isEqualTo(PresenceVerdict.PROBABLE_INSIDE);
  }

  @Test
  void farAwayIsOutside() {
    assertThat(service.evaluate(55.75, 37.62, 20.0)).isEqualTo(PresenceVerdict.OUTSIDE);
  }

  @Test
  void inaccurateNearBoundaryIsUncertain() {
    // ~120 m north of center with 100 m accuracy → distance±accuracy straddles radius
    double lat = 55.7427 + (120.0 / 111_320.0);
    assertThat(service.evaluate(lat, 37.6114, 100.0)).isEqualTo(PresenceVerdict.UNCERTAIN);
  }

  @Test
  void centerWith500mAccuracyIsUncertainNotInside() {
    // Stage 10 repro: accuracy 500m at center with radius 180 → UNCERTAIN (not silent inside).
    assertThat(service.evaluate(55.7427, 37.6114, 500.0))
        .isEqualTo(PresenceVerdict.UNCERTAIN);
  }

  @Test
  void rejectsOutOfRangeCoordinates() {
    assertThatThrownBy(() -> service.evaluate(100.0, 0.0, 5.0))
        .isInstanceOf(ApiException.class)
        .extracting(ex -> ((ApiException) ex).getError())
        .isEqualTo("invalid_coordinates");
  }

  @Test
  void haversineKnownShortDistance() {
    double d = GeofenceService.haversineMeters(55.7427, 37.6114, 55.7427, 37.6114);
    assertThat(d).isLessThan(0.01);
  }
}
