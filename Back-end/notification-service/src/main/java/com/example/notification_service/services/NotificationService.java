package com.example.notification_service.services;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.notification_service.dto.HabitoEvent;
import com.example.notification_service.models.Notificacao;
import com.example.notification_service.repositories.NotificacaoRepository;

@Service
public class NotificationService {

    private final NotificacaoRepository notificacaoRepository;
    private final EntityManager entityManager;

    public NotificationService(NotificacaoRepository notificacaoRepository, EntityManager entityManager) {
        this.notificacaoRepository = notificacaoRepository;
        this.entityManager = entityManager;
    }

    @Transactional
    public void processarEvento(HabitoEvent event) {
        if (event == null || event.usuarioId() == null || event.habitoId() == null
                || event.evento() == null
                || event.nome() == null || event.nome().isBlank() || event.timestamp() == null) {
            throw new IllegalArgumentException("Evento de hábito inválido");
        }

        var texto = textoDoEvento(event);
        UUID id = identificador(event);
        if (notificacaoRepository.existsById(id)) return;

        // A chave primária impede duplicatas entre consumidores. Usar persist evita
        // que a reentrega sobrescreva o estado de leitura de uma notificação.
        entityManager.persist(new Notificacao(id, event.usuarioId(), texto.titulo(),
                texto.mensagem(), event.evento()));
    }

    private UUID identificador(HabitoEvent event) {
        if (event.versao() == null && event.eventoId() == null) {
            String legado = String.join("|", "legado", event.usuarioId().toString(),
                    event.habitoId().toString(), event.evento(), event.timestamp().toString(), event.nome());
            return UUID.nameUUIDFromBytes(legado.getBytes(StandardCharsets.UTF_8));
        }
        if (!Integer.valueOf(1).equals(event.versao()) || event.eventoId() == null) {
            throw new IllegalArgumentException("Versão ou identificador do evento inválido");
        }
        return event.eventoId();
    }

    private record Texto(String titulo, String mensagem) {}

    private Texto textoDoEvento(HabitoEvent event) {
        String nome = "“" + event.nome() + "”.";
        return switch (event.evento()) {
            case "CRIADO" -> new Texto("Hábito criado", "Você criou o hábito " + nome);
            case "ATUALIZADO" -> new Texto("Hábito atualizado", "Você atualizou o hábito " + nome);
            case "DELETADO" -> new Texto("Hábito removido", "Você removeu o hábito " + nome);
            case "CONCLUIDO" -> new Texto("Hábito concluído", "Você concluiu o hábito " + nome);
            default -> throw new IllegalArgumentException("Tipo de evento inválido");
        };
    }
}
