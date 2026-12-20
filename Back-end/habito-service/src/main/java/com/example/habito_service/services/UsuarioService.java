package com.example.habito_service.services;

import com.example.habito_service.Exception.TokenNotFoundException;
import com.example.habito_service.dto.UsuarioAtualizacaoDTO;
import com.example.habito_service.models.Usuario;
import com.example.habito_service.security.TokenService.SessaoAutenticada;
import com.example.habito_service.repositories.UsuarioRepository;
import com.example.habito_service.dto.UsuarioResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.LockModeType;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UsuarioService {
    private final UsuarioRepository usuarioRepository;

    private final EntityManager entityManager;

    public UsuarioService(UsuarioRepository usuarioRepository, EntityManager entityManager) {
        this.entityManager = entityManager;
        this.usuarioRepository = usuarioRepository;
    }

    // A sessão validada pelo filtro pertence a uma conta existente por chave estrangeira.
    public UUID idUsuarioLogado() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof SessaoAutenticada sessao)) {
            throw new TokenNotFoundException("Sessão inválida.");
        }
        return sessao.usuarioId();
    }

    public Usuario buscarUsuarioLogado() {
        return usuarioRepository.findById(idUsuarioLogado())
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
    public Usuario atualizarUsuarioLogado(UsuarioAtualizacaoDTO dto, String revision) {
        if (revision == null || revision.isBlank()) {
            throw new ResponseStatusException(HttpStatus.PRECONDITION_REQUIRED);
        }
        Usuario usuario = buscarUsuarioLogado();
        // O filtro já pode ter carregado a entidade. Releia sob lock até o commit.
        entityManager.refresh(usuario, LockModeType.PESSIMISTIC_WRITE);
        if (!UsuarioResponse.fromEntity(usuario).etag().equals(revision)) {
            throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED);
        }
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
