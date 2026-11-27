package ru.ges2.portrait.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.ges2.portrait.entity.SensorReading;

public interface SensorReadingRepository extends JpaRepository<SensorReading, UUID> {

  Optional<SensorReading> findBySourceAndExternalId(String source, String externalId);

  /**
   * Sum entrances whose interval <em>starts</em> in the Moscow day window. Aligns canvas with
   * analytics day series so multi-day intervals are not double-counted across days.
   */
  @Query(
      """
      select coalesce(sum(s.entrances), 0) from SensorReading s
      where s.intervalStart >= :dayStart and s.intervalStart < :dayEnd
      """)
  long sumEntrancesOverlappingDay(
      @Param("dayStart") Instant dayStart, @Param("dayEnd") Instant dayEnd);

  @Query(
      """
      select s from SensorReading s
      where s.intervalStart < :periodEnd and s.intervalEnd > :periodStart
      order by s.source asc, s.intervalStart asc
      """)
  List<SensorReading> findOverlappingPeriod(
      @Param("periodStart") Instant periodStart, @Param("periodEnd") Instant periodEnd);

  List<SensorReading> findBySourceOrderByIntervalStartAsc(String source);

  void deleteBySource(String source);

  @Query("select max(s.intervalEnd) from SensorReading s")
  Instant findLatestIntervalEnd();

  @Query("select distinct s.source from SensorReading s order by s.source asc")
  List<String> findDistinctSources();
}
