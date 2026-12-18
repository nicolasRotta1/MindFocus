package com.example.habito_service.dto;

import java.time.LocalDate;

import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.HabitoConcluido;

public record ProgressHistoryDTO(LocalDate data, int progresso, Double valor, TipoHabito tipo,
                                 Double metaValor, String unidade) {
    public static ProgressHistoryDTO doDia(LocalDate dia, HabitoConcluido registro) {
        if (registro == null) return new ProgressHistoryDTO(dia, 0, null, null, null, null);
        Double valor = registro.getTipo() == TipoHabito.QUANTITATIVO ? registro.getValor() : null;
        return new ProgressHistoryDTO(dia, registro.percentual(), valor, registro.getTipo(),
                registro.getMetaValor(), registro.getUnidade());
    }
}
