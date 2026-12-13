package com.example.habito_service.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public abstract class PerfilRequest {
    @NotBlank(message = "Informe o nome.")
    @Size(min = 3, max = 80, message = "O nome deve ter entre 3 e 80 caracteres.")
    private String nome;

    @Email(message = "E-mail inválido.")
    @Size(max = 255, message = "O e-mail deve ter até 255 caracteres.")
    private String email;

    @Pattern(regexp = "\\+?\\d{10,15}", message = "Informe de 10 a 15 dígitos no telefone, com + opcional.")
    private String telefone;

    @AssertTrue(message = "Informe um e-mail ou telefone.")
    public boolean isContato() {
        return email != null || telefone != null;
    }

    private String normalizar(String valor) {
        return valor == null || valor.isBlank() ? null : valor.strip();
    }

    public String getNome() { return nome; }
    public String getEmail() { return email; }
    public String getTelefone() { return telefone; }

    public void setNome(String nome) { this.nome = normalizar(nome); }
    public void setEmail(String email) { this.email = normalizar(email); }
    public void setTelefone(String telefone) { this.telefone = normalizar(telefone); }
}
