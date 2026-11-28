package ru.ges2.portrait.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.dto.VisitorHistoryResponse;
import ru.ges2.portrait.dto.VisitorHistoryResponse.AttendedEventItem;
import ru.ges2.portrait.dto.VisitorHistoryResponse.VisitHistoryItem;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ActivityRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;
import ru.ges2.portrait.repository.VisitRepository;

@Service
public class VisitorHistoryService {

  private final VisitorService visitorService;
  private final VisitRepository visitRepository;
  private final ActivityRepository activityRepository;
  private final CulturalEventRepository culturalEventRepository;

  public VisitorHistoryService(
      VisitorService visitorService,
      VisitRepository visitRepository,
      ActivityRepository activityRepository,
      CulturalEventRepository culturalEventRepository) {
    this.visitorService = visitorService;
    this.visitRepository = visitRepository;
    this.activityRepository = activityRepository;
    this.culturalEventRepository = culturalEventRepository;
  }

  @Transactional(readOnly = true)
  public VisitorHistoryResponse history(Optional<UUID> cookieVisitorId) {
    Visitor visitor = visitorService.requireVisitor(cookieVisitorId);
    if (!visitorService.hasGranted(visitor.getId(), ConsentType.PERSONALIZATION)) {
      return new VisitorHistoryResponse(List.of(), List.of());
    }

    List<Visit> visits =
        visitRepository.findByVisitorIdOrderByVisitDateDescStartedAtDesc(visitor.getId());
    List<VisitHistoryItem> visitItems = new ArrayList<>(visits.size());
    for (Visit visit : visits) {
      boolean demo = visit.getEvidence() == VisitEvidence.DEMO_SIMULATED;
      visitItems.add(
          new VisitHistoryItem(
              visit.getVisitDate(),
              visit.getStartedAt(),
              visit.getPurpose(),
              visit.getEvidence(),
              demo));
    }

    List<Activity> activities =
        activityRepository.findByVisitorIdOrderByOccurredAtAsc(visitor.getId());
    // Latest EVENT_ATTENDED per event id (only real attendance — not register/purchase intent).
    Map<String, Activity> attendedByEvent = new LinkedHashMap<>();
    for (Activity activity : activities) {
      if (activity.getType() != ActivityType.EVENT_ATTENDED || activity.getTargetId() == null) {
        continue;
      }
      attendedByEvent.put(activity.getTargetId(), activity);
    }
    List<AttendedEventItem> attended = new ArrayList<>();
    for (Map.Entry<String, Activity> entry : attendedByEvent.entrySet()) {
      String eventId = entry.getKey();
      Activity activity = entry.getValue();
      String title =
          culturalEventRepository
              .findById(eventId)
              .map(CulturalEvent::getTitle)
              .orElse(eventId);
      attended.add(new AttendedEventItem(eventId, title, activity.getOccurredAt()));
    }
    attended.sort((a, b) -> b.attendedAt().compareTo(a.attendedAt()));

    return new VisitorHistoryResponse(List.copyOf(visitItems), List.copyOf(attended));
  }
}
