package com.example.habito_service.enums;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;

public enum FrequenciaHabito {
    DIARIO, SEMANAL, MENSAL;

    public LocalDate inicio(LocalDate dia) {
        return switch (this) {
            case DIARIO -> dia;
            case SEMANAL -> dia.with(DayOfWeek.MONDAY);
            case MENSAL -> dia.withDayOfMonth(1);
        };
    }

    public LocalDate fim(LocalDate dia) {
        return switch (this) {
            case DIARIO -> dia;
            case SEMANAL -> dia.with(DayOfWeek.SUNDAY);
            case MENSAL -> dia.with(TemporalAdjusters.lastDayOfMonth());
        };
    }
}
