package com.example.habito_service.controllers;

import com.example.habito_service.dto.UsuarioAtualizacaoDTO;
import com.example.habito_service.dto.UsuarioResponse;
import com.example.habito_service.services.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    @GetMapping("/atual")
    public ResponseEntity<UsuarioResponse> getUsuarioLogado() {
        return perfil(UsuarioResponse.fromEntity(usuarioService.buscarUsuarioLogado()));
    }

    private ResponseEntity<UsuarioResponse> perfil(UsuarioResponse perfil) {
        return ResponseEntity.ok().eTag(perfil.etag()).body(perfil);
    }

    @GetMapping("/{id}")
    public UsuarioResponse buscarPorId(@PathVariable UUID id) {
        return UsuarioResponse.fromEntity(usuarioService.buscarPorId(id));
    }

    @PutMapping("/atual")
    public ResponseEntity<UsuarioResponse> atualizarUsuario(
            @Valid @RequestBody UsuarioAtualizacaoDTO dto,
            @RequestHeader(value = "If-Match", required = false) String revision) {
        return perfil(UsuarioResponse.fromEntity(usuarioService.atualizarUsuarioLogado(dto, revision)));
    }

    @DeleteMapping("/atual")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletarUsuarioLogado() {
        usuarioService.removerUsuarioLogado();
    }
}
