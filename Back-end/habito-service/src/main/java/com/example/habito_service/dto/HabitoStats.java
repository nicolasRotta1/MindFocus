package com.example.habito_service.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record HabitoStats(UUID habitoId, String nomeHabito, int streakAtual, boolean concluidoHoje,
                          long totalConclusoes, long concluidasEsteMes, List<LocalDate> historico,
                          LocalDate dataConsulta) {}
