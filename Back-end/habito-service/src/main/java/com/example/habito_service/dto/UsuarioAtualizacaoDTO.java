package com.example.habito_service.dto;

import com.fasterxml.jackson.annotation.JsonAnySetter;

public class UsuarioAtualizacaoDTO extends PerfilRequest {
    @JsonAnySetter
    public void rejeitarCampoDesconhecido(String campo, Object valor) {
        throw new IllegalArgumentException("Campo não permitido na atualização de perfil.");
    }
}
