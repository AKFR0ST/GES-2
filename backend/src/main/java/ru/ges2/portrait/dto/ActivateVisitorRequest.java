package ru.ges2.portrait.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/** Voluntary profile activation. visitorId from the body is ignored if present. */
public record ActivateVisitorRequest(
    @Email @Size(max = 320) String email) {}
