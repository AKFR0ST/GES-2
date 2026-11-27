package ru.ges2.portrait.repository;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.Visitor;

public interface VisitorRepository extends JpaRepository<Visitor, UUID> {}
