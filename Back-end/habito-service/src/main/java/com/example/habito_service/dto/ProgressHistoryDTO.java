package com.example.habito_service.dto;

import java.time.LocalDate;

import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.HabitoConcluido;

public record ProgressHistoryDTO(LocalDate data, boolean previsto, FrequenciaHabito frequencia,
                                 int progresso, Double valor, TipoHabito tipo, Double metaValor, String unidade) {
    public static ProgressHistoryDTO doDia(LocalDate dia, FrequenciaHabito frequencia, HabitoConcluido registro) {
        if (frequencia == null || registro == null) {
            return new ProgressHistoryDTO(dia, frequencia != null, frequencia, 0, null, null, null, null);
        }
        Double valor = registro.getTipo() == TipoHabito.QUANTITATIVO ? registro.getValor() : null;
        return new ProgressHistoryDTO(dia, true, frequencia, registro.percentual(), valor, registro.getTipo(),
                registro.getMetaValor(), registro.getUnidade());
    }
}
