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
        if (event == null || event.getUsuarioId() == null || event.getHabitoId() == null
                || event.getEvento() == null
                || event.getNome() == null || event.getNome().isBlank() || event.getTimestamp() == null) {
            throw new IllegalArgumentException("Evento de hábito inválido");
        }

        var texto = textoDoEvento(event);
        UUID id = identificador(event);
        if (notificacaoRepository.existsById(id)) return;

        // A PK garante unicidade mesmo com consumidores concorrentes. Não fazer merge:
        // uma reentrega não pode sobrescrever o estado de leitura da notificação.
        entityManager.persist(new Notificacao(id, event.getUsuarioId(), texto.titulo(),
                texto.mensagem(), event.getEvento()));
    }

    private UUID identificador(HabitoEvent event) {
        if (event.getVersao() == null && event.getEventoId() == null) {
            String legado = String.join("|", "legado", event.getUsuarioId().toString(),
                    event.getHabitoId().toString(), event.getEvento(), event.getTimestamp().toString(), event.getNome());
            return UUID.nameUUIDFromBytes(legado.getBytes(StandardCharsets.UTF_8));
        }
        if (!Integer.valueOf(1).equals(event.getVersao()) || event.getEventoId() == null) {
            throw new IllegalArgumentException("Versão ou identificador do evento inválido");
        }
        return event.getEventoId();
    }

    private record Texto(String titulo, String mensagem) {}

    private Texto textoDoEvento(HabitoEvent event) {
        String nome = "“" + event.getNome() + "”.";
        return switch (event.getEvento()) {
            case "CRIADO" -> new Texto("Hábito criado", "Você criou o hábito " + nome);
            case "ATUALIZADO" -> new Texto("Hábito atualizado", "Você atualizou o hábito " + nome);
            case "DELETADO" -> new Texto("Hábito removido", "Você removeu o hábito " + nome);
            case "CONCLUIDO" -> new Texto("Hábito concluído", "Você concluiu o hábito " + nome);
            default -> throw new IllegalArgumentException("Tipo de evento inválido");
        };
    }
}
