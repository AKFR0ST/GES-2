package ru.ges2.portrait.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.ges2.portrait.entity.TicketRecord;

public interface TicketRecordRepository extends JpaRepository<TicketRecord, UUID> {

  Optional<TicketRecord> findBySourceAndExternalTicketId(String source, String externalTicketId);

  void deleteBySource(String source);

  boolean existsBySourceAndExternalTicketIdAndVisitorIdIsNotNull(
      String source, String externalTicketId);

  @Query(
      """
      select t from TicketRecord t
      where t.occurredAt >= :start and t.occurredAt < :end
      order by t.eventId asc, t.occurredAt asc
      """)
  List<TicketRecord> findInPeriod(
      @Param("start") Instant start, @Param("end") Instant end);

  @Query("select max(t.occurredAt) from TicketRecord t")
  Instant findLatestOccurredAt();

  @Query("select distinct t.source from TicketRecord t order by t.source asc")
  List<String> findDistinctSources();
}
