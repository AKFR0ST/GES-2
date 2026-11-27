package ru.ges2.portrait.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.AppMeta;

public interface AppMetaRepository extends JpaRepository<AppMeta, String> {}
