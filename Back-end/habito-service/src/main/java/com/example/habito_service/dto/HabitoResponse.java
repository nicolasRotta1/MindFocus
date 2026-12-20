package com.example.habito_service.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.StatusHabito;
import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.Habito;
import com.example.habito_service.models.HabitoConcluido;

public record HabitoResponse(UUID id, String nome, boolean concluido, int progresso, StatusHabito status,
                             TipoHabito tipo, FrequenciaHabito frequencia, Double metaValor, String unidade,
                             Double valorHoje, boolean registradoHoje, String revisao, int streakAtual, LocalDate dataConsulta,
                             LocalDate inicioPeriodo, LocalDate fimPeriodo,
                             LocalDateTime criadoEm, LocalDateTime atualizadoEm) {

    public static HabitoResponse fromEntity(Habito habito, LocalDate hoje) {
        return fromEntity(habito, hoje, habito.registroEm(hoje), habito.sequencia(hoje));
    }

    public static HabitoResponse fromEntity(Habito habito, LocalDate hoje,
                                            Optional<HabitoConcluido> registro, int sequencia) {
        boolean concluido = registro.filter(HabitoConcluido::atingiuMeta).isPresent();
        Double valor = habito.getTipo() == TipoHabito.QUANTITATIVO
                ? registro.map(HabitoConcluido::getValor).orElse(null) : null;
        return new HabitoResponse(habito.getId(), habito.getNome(), concluido,
                registro.map(HabitoConcluido::percentual).orElse(0),
                concluido ? StatusHabito.CONCLUIDO : StatusHabito.PENDENTE,
                habito.getTipo(), habito.getFrequencia(), habito.getMetaValor(), habito.getUnidade(),
                valor, registro.isPresent(), habito.revisao(hoje), sequencia, hoje,
                habito.inicioPeriodo(hoje), habito.getFrequencia().fim(hoje),
                habito.getCriadoEm(), habito.getAtualizadoEm());
    }
}
