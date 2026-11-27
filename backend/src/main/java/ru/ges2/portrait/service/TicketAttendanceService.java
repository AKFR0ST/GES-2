package ru.ges2.portrait.service;

import java.time.Clock;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ActivitySource;
import ru.ges2.portrait.domain.ActivityType;
import ru.ges2.portrait.entity.Activity;
import ru.ges2.portrait.entity.TicketRecord;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.repository.ActivityRepository;

/**
 * Trusted VALIDATED ticket with a known visitor link may create/update an observed visit and emit
 * EVENT_ATTENDED exactly once. Registration/purchase alone never confirm physical attendance.
 */
@Service
public class TicketAttendanceService {

  private final VisitService visitService;
  private final ActivityRepository activityRepository;
  private final Clock clock;

  public TicketAttendanceService(
      VisitService visitService, ActivityRepository activityRepository, Clock clock) {
    this.visitService = visitService;
    this.activityRepository = activityRepository;
    this.clock = clock;
  }

  @Transactional
  public void applyTrustedValidation(TicketRecord ticket) {
    if (ticket.getVisitorId() == null || !ticket.getStatus().isAttendanceSignal()) {
      return;
    }
    Visit visit = visitService.upsertFromTrustedTicket(ticket.getVisitorId(), ticket.getOccurredAt());
    ensureEventAttendedOnce(ticket, visit);
  }

  private void ensureEventAttendedOnce(TicketRecord ticket, Visit visit) {
    List<Activity> existing =
        activityRepository.findByVisitorIdOrderByOccurredAtAsc(ticket.getVisitorId());
    boolean already =
        existing.stream()
            .anyMatch(
                a ->
                    a.getType() == ActivityType.EVENT_ATTENDED
                        && ticket.getEventId().equals(a.getTargetId()));
    if (already) {
      return;
    }
    Map<String, Object> properties = new LinkedHashMap<>();
    properties.put("ticketSource", ticket.getSource());
    properties.put("externalTicketId", ticket.getExternalTicketId());
    properties.put("trustedLink", true);
    Activity activity =
        new Activity(
            UUID.randomUUID(),
            ticket.getVisitorId(),
            ActivityType.EVENT_ATTENDED,
            ActivitySource.SERVER,
            ticket.getEventId(),
            properties,
            ticket.getOccurredAt() != null ? ticket.getOccurredAt() : clock.instant());
    activity.setVisitId(visit.getId());
    activityRepository.save(activity);
  }
}
