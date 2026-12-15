package com.example.habito_service.dto;

import com.example.habito_service.models.Usuario;
import org.springframework.util.DigestUtils;

import java.nio.charset.StandardCharsets;

public record UsuarioResponse(String nome, String email, String telefone) {
    public static UsuarioResponse fromEntity(Usuario usuario) {
        return new UsuarioResponse(usuario.getNome(), usuario.getEmail(), usuario.getTelefone());
    }

    // Identifica apenas a representação editável, sem expor uma nova coluna na API.
    public String etag() {
        String value = nome.length() + ":" + nome + field(email) + field(telefone);
        return "\"" + DigestUtils.md5DigestAsHex(value.getBytes(StandardCharsets.UTF_8)) + "\"";
    }

    private String field(String value) {
        return value == null ? "-1:" : value.length() + ":" + value;
    }
}
