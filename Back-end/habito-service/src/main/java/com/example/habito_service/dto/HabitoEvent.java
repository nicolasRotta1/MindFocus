package com.example.habito_service.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record HabitoEvent(UUID eventoId, int versao, UUID habitoId, String nome, UUID usuarioId,
                          String evento, LocalDateTime timestamp) {
    public HabitoEvent(UUID habitoId, String nome, UUID usuarioId, String evento, LocalDateTime timestamp) {
        this(UUID.randomUUID(), 1, habitoId, nome, usuarioId, evento, timestamp);
    }
}
