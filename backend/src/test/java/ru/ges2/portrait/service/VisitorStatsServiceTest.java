package ru.ges2.portrait.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import ru.ges2.portrait.domain.ActivitySource;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.entity.Activity;

class VisitorStatsServiceTest {

  @Test
  void currentFavoritesUsesLatestStateAndDoesNotInflate() {
    UUID visitorId = UUID.randomUUID();
    Instant t0 = Instant.parse("2026-11-27T10:00:00Z");
    List<Activity> activities =
        List.of(
            activity(visitorId, ActivityType.EVENT_FAVORITED, "e1", t0),
            activity(visitorId, ActivityType.EVENT_FAVORITED, "e1", t0.plusSeconds(1)),
            activity(visitorId, ActivityType.EVENT_FAVORITED, "e2", t0.plusSeconds(2)),
            activity(visitorId, ActivityType.EVENT_UNFAVORITED, "e1", t0.plusSeconds(3)),
            activity(visitorId, ActivityType.EVENT_FAVORITED, "e1", t0.plusSeconds(4)));

    Set<String> favorites = VisitorStatsService.currentFavorites(activities);

    assertThat(favorites).containsExactly("e2", "e1");
  }

  private static Activity activity(
      UUID visitorId, ActivityType type, String targetId, Instant at) {
    return new Activity(
        UUID.randomUUID(), visitorId, type, ActivitySource.CLIENT, targetId, Map.of(), at);
  }
}
