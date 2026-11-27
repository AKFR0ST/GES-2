package ru.ges2.portrait.service.analytics;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.domain.VisitGoal;
import ru.ges2.portrait.entity.Consent;
import ru.ges2.portrait.entity.Visit;
import ru.ges2.portrait.entity.Visitor;
import ru.ges2.portrait.repository.ConsentRepository;
import ru.ges2.portrait.repository.VisitRepository;
import ru.ges2.portrait.repository.VisitorRepository;

/**
 * Admin-only CRM CSV: voluntary email + active MARKETING consent. Withdrawn consent excludes the
 * contact from the next export. No mail sends.
 */
@Service
public class CrmExportService {

  private final ConsentRepository consentRepository;
  private final VisitorRepository visitorRepository;
  private final VisitRepository visitRepository;

  public CrmExportService(
      ConsentRepository consentRepository,
      VisitorRepository visitorRepository,
      VisitRepository visitRepository) {
    this.consentRepository = consentRepository;
    this.visitorRepository = visitorRepository;
    this.visitRepository = visitRepository;
  }

  @Transactional(readOnly = true)
  public String exportCsv(String fromParam, String toParam, java.time.Clock clock) {
    AnalyticsPeriod period = AnalyticsPeriod.resolve(fromParam, toParam, clock);
    List<Consent> marketing = consentRepository.findByTypeAndGrantedTrue(ConsentType.MARKETING);
    if (marketing.isEmpty()) {
      return header();
    }
    Map<UUID, Consent> byVisitor = new LinkedHashMap<>();
    for (Consent consent : marketing) {
      byVisitor.put(consent.getVisitorId(), consent);
    }
    List<Visitor> visitors = visitorRepository.findWithEmailByIdIn(byVisitor.keySet());
    List<Visit> visits =
        visitRepository.findByVisitDateGreaterThanEqualAndVisitDateLessThanEqualOrderByVisitDateAsc(
            period.from(), period.to());
    Map<UUID, Set<String>> segments = new LinkedHashMap<>();
    for (Visit visit : visits) {
      VisitGoal goal = VisitGoal.fromPurpose(visit.getPurpose());
      segments
          .computeIfAbsent(visit.getVisitorId(), id -> new LinkedHashSet<>())
          .add(goal.name());
    }

    StringBuilder sb = new StringBuilder(header());
    // Stable order by email then id.
    visitors.sort(
        (a, b) -> {
          int c = a.getEmail().compareToIgnoreCase(b.getEmail());
          return c != 0 ? c : a.getId().compareTo(b.getId());
        });
    for (Visitor visitor : visitors) {
      Consent consent = byVisitor.get(visitor.getId());
      if (consent == null || !consent.isGranted()) {
        continue;
      }
      Set<String> segs = segments.getOrDefault(visitor.getId(), Set.of());
      String segmentField =
          segs.stream().sorted().collect(Collectors.joining(";"));
      sb.append(escape(visitor.getEmail()))
          .append(',')
          .append(escape(segmentField.isEmpty() ? "NONE_IN_PERIOD" : segmentField))
          .append(',')
          .append(escape(consent.getUpdatedAt().toString()))
          .append('\n');
    }
    return sb.toString();
  }

  private static String header() {
    return "email,segments,marketing_consent_updated_at\n";
  }

  /** CSV + formula-safe escaping (prefix dangerous cells). */
  static String escape(String raw) {
    if (raw == null) {
      return "";
    }
    String value = raw;
    if (!value.isEmpty()) {
      char first = value.charAt(0);
      if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t') {
        value = "'" + value;
      }
    }
    boolean needsQuotes =
        value.indexOf(',') >= 0
            || value.indexOf('"') >= 0
            || value.indexOf('\n') >= 0
            || value.indexOf('\r') >= 0;
    if (!needsQuotes) {
      return value;
    }
    return '"' + value.replace("\"", "\"\"") + '"';
  }
}
