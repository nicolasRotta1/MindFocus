package com.example.habito_service.dto;

import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.TipoHabito;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record HabitoRequest(
        @NotBlank(message = "O nome do hábito é obrigatório")
        @Size(max = 120, message = "O nome deve ter até 120 caracteres.")
        String nome,
        TipoHabito tipo,
        FrequenciaHabito frequencia,
        @Positive(message = "A meta deve ser maior que zero.")
        Double metaValor,
        @Size(max = 50, message = "A unidade deve ter até 50 caracteres.")
        String unidade
) {}
