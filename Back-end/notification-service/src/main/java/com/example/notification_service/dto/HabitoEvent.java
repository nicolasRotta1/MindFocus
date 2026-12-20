package com.example.notification_service.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.LocalDateTime;
import java.util.UUID;

// Eventos anteriores à versão 1 podem chegar sem versão e sem identificador.
@JsonIgnoreProperties("userEmail")
public record HabitoEvent(UUID eventoId, Integer versao, UUID habitoId, String nome, UUID usuarioId,
                          String evento, LocalDateTime timestamp) {}
