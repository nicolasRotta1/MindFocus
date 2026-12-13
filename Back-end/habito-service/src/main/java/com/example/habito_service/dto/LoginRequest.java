package com.example.habito_service.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "Informe o e-mail ou telefone.") String identificador,
        @NotBlank(message = "Informe a senha.") String senha
) {}
