package ru.ges2.portrait.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.CulturalEvent;

public interface CulturalEventRepository extends JpaRepository<CulturalEvent, String> {

  List<CulturalEvent> findAllByOrderByStartsAtAsc();
}
