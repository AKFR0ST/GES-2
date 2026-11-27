package ru.ges2.portrait.dto;

import jakarta.validation.constraints.NotNull;
import ru.ges2.portrait.domain.ConsentType;

public record ConsentUpdateRequest(
    @NotNull ConsentType type, @NotNull Boolean granted) {}
