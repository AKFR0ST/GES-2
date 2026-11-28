package ru.ges2.portrait.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.EventCategory;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.dto.CanvasAggregateResponse;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.exception.ApiException;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.repository.SensorReadingRepository;
import ru.ges2.portrait.repository.VisitRepository;

@Service
public class CanvasAggregateService {

  public static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  private final ActivityRepository activityRepository;
  private final CulturalEventRepository eventRepository;
  private final SensorReadingRepository sensorReadingRepository;
  private final VisitRepository visitRepository;
  private final Ges2Properties properties;
  private final Clock clock;

  public CanvasAggregateService(
      ActivityRepository activityRepository,
      CulturalEventRepository eventRepository,
      SensorReadingRepository sensorReadingRepository,
      VisitRepository visitRepository,
      Ges2Properties properties,
      Clock clock) {
    this.activityRepository = activityRepository;
    this.eventRepository = eventRepository;
    this.sensorReadingRepository = sensorReadingRepository;
    this.visitRepository = visitRepository;
    this.properties = properties;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public CanvasAggregateResponse aggregate(String dateParam) {
    LocalDate date = resolveDate(dateParam);
    Instant start = date.atStartOfDay(MOSCOW).toInstant();
    Instant end = date.plusDays(1).atStartOfDay(MOSCOW).toInstant();

    List<Activity> activities =
        activityRepository.findByOccurredAtGreaterThanEqualAndOccurredAtLessThanOrderByOccurredAtAsc(
            start, end);

    Map<String, Integer> rawByAction = emptyActionCounts();
    Map<String, Integer> rawByCategory = emptyCategoryCounts();
    Set<java.util.UUID> profiles = new LinkedHashSet<>();
    int rawInteractions = 0;

    // Favorite toggle loops: keep only the latest FAVORITED/UNFAVORITED state per visitor+target
    // within the day, then count membership once (same spirit as personal stats).
    Map<String, Boolean> favoriteState = new LinkedHashMap<>();
    Map<String, Activity> favoriteSample = new LinkedHashMap<>();
    for (Activity activity : activities) {
      profiles.add(activity.getVisitorId());
      if (activity.getType() == ActivityType.EVENT_FAVORITED
          || activity.getType() == ActivityType.EVENT_UNFAVORITED) {
        if (activity.getTargetId() == null) {
          continue;
        }
        String key = activity.getVisitorId() + "|" + activity.getTargetId();
        favoriteState.put(key, activity.getType() == ActivityType.EVENT_FAVORITED);
        favoriteSample.put(key, activity);
        continue;
      }
      rawInteractions++;
      rawByAction.merge(activity.getType().name(), 1, Integer::sum);
      bumpCategory(rawByCategory, activity);
    }
    for (Map.Entry<String, Boolean> entry : favoriteState.entrySet()) {
      if (!Boolean.TRUE.equals(entry.getValue())) {
        continue;
      }
      rawInteractions++;
      rawByAction.merge(ActivityType.EVENT_FAVORITED.name(), 1, Integer::sum);
      bumpCategory(rawByCategory, favoriteSample.get(entry.getKey()));
    }

    int threshold = properties.getCanvas().activeThreshold();
    Map<String, Integer> countsByAction = SmallGroupSuppressor.suppress(rawByAction, threshold);
    Map<String, Integer> countsByCategory =
        SmallGroupSuppressor.suppress(rawByCategory, threshold);

    // If category mass was dropped (OTHER still below threshold), withhold the whole category
    // breakdown so remaining large buckets cannot reveal the suppressed remainder via subtraction.
    int rawCategorySum = SmallGroupSuppressor.sum(rawByCategory);
    if (SmallGroupSuppressor.sum(countsByCategory) < rawCategorySum) {
      countsByCategory = Map.of();
    }

    // Align published interactions with the action map so suppressed mass cannot be inferred.
    int publishedInteractions = SmallGroupSuppressor.sum(countsByAction);
    int observedProfiles = profiles.size();
    if (publishedInteractions == 0 && rawInteractions > 0 && rawInteractions < threshold) {
      // Entire day is a small group: hide profile count as well (empty public view).
      observedProfiles = 0;
    }

    // Counter entrances for the Moscow day — NEVER summed with digital visits or tickets.
    long entranceSum = sensorReadingRepository.sumEntrancesOverlappingDay(start, end);
    Integer estimatedTotalVisits = entranceSum > 0 ? (int) entranceSum : null;

    boolean artificial = properties.getCanvas().isArtificialData();
    String dataMode = artificial ? "ARTIFICIAL" : "OBSERVED";

    // Digital visits (one profile × Moscow day). DEMO_SIMULATED only in ARTIFICIAL mode.
    // Never summed with sensor entrances. Small-group counts publish as 0.
    long rawDigitalVisits =
        artificial
            ? visitRepository.countByVisitDate(date)
            : visitRepository.countByVisitDateAndEvidenceNot(date, VisitEvidence.DEMO_SIMULATED);
    int observedDigitalVisits =
        rawDigitalVisits > 0 && rawDigitalVisits < threshold ? 0 : (int) rawDigitalVisits;

    long seed = daySeed(date);
    String revision =
        revisionHash(
            date,
            observedProfiles,
            publishedInteractions,
            countsByCategory,
            countsByAction,
            dataMode,
            threshold,
            estimatedTotalVisits,
            observedDigitalVisits);

    return new CanvasAggregateResponse(
        date.toString(),
        seed,
        revision,
        observedProfiles,
        publishedInteractions,
        countsByCategory,
        countsByAction,
        estimatedTotalVisits,
        observedDigitalVisits,
        dataMode,
        threshold);
  }

  LocalDate resolveDate(String dateParam) {
    if (dateParam == null || dateParam.isBlank()) {
      return LocalDate.now(clock.withZone(MOSCOW));
    }
    try {
      return LocalDate.parse(dateParam.trim());
    } catch (DateTimeParseException ex) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "invalid_date", "date must be YYYY-MM-DD: " + dateParam);
    }
  }

  static long daySeed(LocalDate date) {
    // Stable day seed so composition positions stay fixed while revision tracks content.
    String material = "ges2-canvas:" + date;
    int h = 0x811c9dc5;
    for (byte b : material.getBytes(StandardCharsets.UTF_8)) {
      h ^= b & 0xff;
      h *= 0x01000193;
    }
    return Integer.toUnsignedLong(h);
  }

  static String revisionHash(
      LocalDate date,
      int observedProfiles,
      int interactions,
      Map<String, Integer> countsByCategory,
      Map<String, Integer> countsByAction,
      String dataMode,
      int threshold,
      Integer estimatedTotalVisits,
      int observedDigitalVisits) {
    StringBuilder sb = new StringBuilder();
    sb.append(date).append('|').append(observedProfiles).append('|').append(interactions);
    sb.append('|').append(dataMode).append('|').append(threshold);
    sb.append('|').append(estimatedTotalVisits == null ? "null" : estimatedTotalVisits);
    sb.append('|').append(observedDigitalVisits);
    appendSorted(sb, countsByCategory);
    appendSorted(sb, countsByAction);
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      byte[] hash = digest.digest(sb.toString().getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hash).substring(0, 16);
    } catch (NoSuchAlgorithmException e) {
      return Integer.toHexString(sb.toString().hashCode());
    }
  }

  private static void appendSorted(StringBuilder sb, Map<String, Integer> map) {
    sb.append('|');
    new TreeMap<>(map)
        .forEach((k, v) -> sb.append(k).append('=').append(v).append(';'));
  }

  private Map<String, Integer> emptyActionCounts() {
    Map<String, Integer> map = new LinkedHashMap<>();
    for (ActivityType type : ActivityType.values()) {
      if (type == ActivityType.EVENT_UNFAVORITED) {
        continue;
      }
      if (type.isClientAllowed() || type == ActivityType.EVENT_ATTENDED) {
        map.put(type.name(), 0);
      }
    }
    return map;
  }

  private Map<String, Integer> emptyCategoryCounts() {
    Map<String, Integer> map = new LinkedHashMap<>();
    for (EventCategory category : EventCategory.values()) {
      map.put(category.name(), 0);
    }
    return map;
  }

  private void bumpCategory(Map<String, Integer> countsByCategory, Activity activity) {
    if (activity.getTargetId() == null) {
      return;
    }
    switch (activity.getType()) {
      case EVENT_VIEWED,
          EVENT_FAVORITED,
          EVENT_REGISTERED,
          EVENT_PURCHASE_INTENT,
          EVENT_ATTENDED ->
          eventRepository
              .findById(activity.getTargetId())
              .map(CulturalEvent::getCategory)
              .ifPresent(
                  category -> {
                    int bump = activity.getType() == ActivityType.EVENT_ATTENDED ? 2 : 1;
                    countsByCategory.merge(category.name(), bump, Integer::sum);
                  });
      default -> {
        // artwork / purpose / route do not map to event categories
      }
    }
  }
}
