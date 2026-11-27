package ru.ges2.portrait.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.ges2.portrait.domain.ConsentType;
import ru.ges2.portrait.entity.Consent;

public interface ConsentRepository extends JpaRepository<Consent, UUID> {

  List<Consent> findByVisitorId(UUID visitorId);

  void deleteByVisitorId(UUID visitorId);

  Optional<Consent> findByVisitorIdAndType(UUID visitorId, ConsentType type);

  List<Consent> findByTypeAndGrantedTrue(ConsentType type);

  @Query(
      """
      select c from Consent c
      where c.type = :type and c.granted = true and c.visitorId in :visitorIds
      """)
  List<Consent> findGrantedForVisitors(
      @Param("type") ConsentType type, @Param("visitorIds") Collection<UUID> visitorIds);
}
