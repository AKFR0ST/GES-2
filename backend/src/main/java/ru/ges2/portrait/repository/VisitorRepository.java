package ru.ges2.portrait.repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.ges2.portrait.entity.Visitor;

public interface VisitorRepository extends JpaRepository<Visitor, UUID> {

  @Query(
      """
      select v from Visitor v
      where v.email is not null and trim(v.email) <> ''
        and v.id in :ids
      """)
  List<Visitor> findWithEmailByIdIn(@Param("ids") Collection<UUID> ids);

  long countByProfileLinkedAtIsNotNull();

  long countByProfileLinkedAtIsNull();

  List<Visitor> findByProfileLinkedAtIsNotNull();

  long countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(Instant start, Instant end);

  long countByProfileLinkedAtGreaterThanEqualAndProfileLinkedAtLessThan(
      Instant start, Instant end);
}
