package ru.ges2.portrait.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.ges2.portrait.entity.Artwork;

public interface ArtworkRepository extends JpaRepository<Artwork, String> {}
