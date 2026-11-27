package ru.ges2.portrait.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.entity.Consent;

public interface ConsentRepository extends JpaRepository<Consent, UUID> {

  List<Consent> findByVisitorId(UUID visitorId);

  Optional<Consent> findByVisitorIdAndType(UUID visitorId, ConsentType type);
}
