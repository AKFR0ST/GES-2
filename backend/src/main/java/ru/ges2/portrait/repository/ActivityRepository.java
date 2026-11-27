package ru.ges2.portrait.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.Activity;

public interface ActivityRepository extends JpaRepository<Activity, UUID> {

  List<Activity> findByVisitorIdOrderByOccurredAtAsc(UUID visitorId);

  void deleteByVisitorId(UUID visitorId);

  long countByVisitorId(UUID visitorId);
}
