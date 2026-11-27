package ru.ges2.portrait.dto;

/** Optional check-out. Duration is only computed when both moments are reliably observed. */
public record CheckOutRequest(Boolean voluntary) {}
