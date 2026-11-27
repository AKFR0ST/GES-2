package ru.ges2.portrait.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.TicketRecord;

public interface TicketRecordRepository extends JpaRepository<TicketRecord, UUID> {

  Optional<TicketRecord> findBySourceAndExternalTicketId(String source, String externalTicketId);

  boolean existsBySourceAndExternalTicketIdAndVisitorIdIsNotNull(
      String source, String externalTicketId);
}
