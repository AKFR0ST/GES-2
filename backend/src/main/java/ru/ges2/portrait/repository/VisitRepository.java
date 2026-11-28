package ru.ges2.portrait.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.ges2.portrait.domain.VisitEvidence;
import ru.ges2.portrait.entity.Visit;

public interface VisitRepository extends JpaRepository<Visit, UUID> {

  Optional<Visit> findByVisitorIdAndVisitDate(UUID visitorId, LocalDate visitDate);

  long countByVisitorId(UUID visitorId);

  List<Visit> findByVisitorIdOrderByVisitDateDescStartedAtDesc(UUID visitorId);

  void deleteByVisitorId(UUID visitorId);

  long countByVisitDate(LocalDate visitDate);

  long countByVisitDateAndEvidenceNot(LocalDate visitDate, VisitEvidence evidence);

  List<Visit> findByVisitDateGreaterThanEqualAndVisitDateLessThanEqualOrderByVisitDateAsc(
      LocalDate from, LocalDate to);

  @Query(
      """
      select count(distinct v.visitorId) from Visit v
      where v.visitDate >= :from and v.visitDate <= :to
      """)
  long countDistinctVisitorsInPeriod(@Param("from") LocalDate from, @Param("to") LocalDate to);

  @Query(
      """
      select v.visitorId from Visit v
      where v.visitDate >= :from and v.visitDate <= :to
      group by v.visitorId
      having count(distinct v.visitDate) >= 2
      """)
  List<UUID> findRepeatVisitorIds(@Param("from") LocalDate from, @Param("to") LocalDate to);
}
