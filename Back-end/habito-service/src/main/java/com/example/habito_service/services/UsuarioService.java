package com.example.habito_service.services;

import com.example.habito_service.Exception.TokenNotFoundException;
import com.example.habito_service.dto.UsuarioAtualizacaoDTO;
import com.example.habito_service.models.Usuario;
import com.example.habito_service.repositories.UsuarioRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UsuarioService {
    private final UsuarioRepository usuarioRepository;

    public UsuarioService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    public Usuario buscarUsuarioLogado() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UUID id)) {
            throw new TokenNotFoundException("Sessão inválida.");
        }
        return usuarioRepository.findById(id)
                .orElseThrow(() -> new TokenNotFoundException("Sessão inválida."));
    }

    public Usuario buscarPorId(UUID id) {
        Usuario usuario = buscarUsuarioLogado();
        if (!usuario.getId().equals(id)) {
            throw new EntityNotFoundException();
        }
        return usuario;
    }

    @Transactional
    public Usuario atualizarUsuarioLogado(UsuarioAtualizacaoDTO dto) {
        Usuario usuario = buscarUsuarioLogado();
        usuario.setNome(dto.getNome());
        usuario.setEmail(dto.getEmail());
        usuario.setTelefone(dto.getTelefone());
        return usuarioRepository.saveAndFlush(usuario);
    }

    @Transactional
    public void removerUsuarioLogado() {
        usuarioRepository.delete(buscarUsuarioLogado());
    }
}
