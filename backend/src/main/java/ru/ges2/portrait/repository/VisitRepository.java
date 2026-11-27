package ru.ges2.portrait.repository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.Visit;

public interface VisitRepository extends JpaRepository<Visit, UUID> {

  Optional<Visit> findByVisitorIdAndVisitDate(UUID visitorId, LocalDate visitDate);

  long countByVisitorId(UUID visitorId);

  long countByVisitDate(LocalDate visitDate);
}
