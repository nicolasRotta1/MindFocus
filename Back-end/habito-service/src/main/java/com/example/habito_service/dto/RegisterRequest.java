package com.example.habito_service.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class RegisterRequest extends PerfilRequest {
    @NotBlank(message = "A senha é obrigatória.")
    @Size(min = 8, message = "A senha deve conter pelo menos 8 caracteres.")
    private String senha;

    public String getSenha() { return senha; }
    public void setSenha(String senha) { this.senha = senha; }
}
