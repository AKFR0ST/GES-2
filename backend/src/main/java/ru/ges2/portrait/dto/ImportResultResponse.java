package ru.ges2.portrait.dto;

import java.util.List;

public record ImportResultResponse(
    String kind,
    String source,
    int accepted,
    int updated,
    int unchanged,
    List<String> errors) {}
