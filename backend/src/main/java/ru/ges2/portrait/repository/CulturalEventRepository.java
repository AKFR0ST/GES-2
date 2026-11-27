package ru.ges2.portrait.repository;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.ges2.portrait.entity.CulturalEvent;

public interface CulturalEventRepository extends JpaRepository<CulturalEvent, String> {

  List<CulturalEvent> findAllByOrderByStartsAtAsc();

  @Query(
      """
      select e from CulturalEvent e
      where e.startsAt >= :now
      order by e.startsAt asc, e.id asc
      """)
  List<CulturalEvent> findCurrentAndUpcoming(@Param("now") Instant now);
}
