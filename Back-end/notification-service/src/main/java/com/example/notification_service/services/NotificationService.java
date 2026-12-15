package com.example.notification_service.services;

import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.UUID;

import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.notification_service.dto.HabitoEvent;
import com.example.notification_service.models.Notificacao;
import com.example.notification_service.repositories.NotificacaoRepository;

@Service
public class NotificationService {

    private static final Set<String> TIPOS = Set.of("CRIADO", "ATUALIZADO", "DELETADO", "CONCLUIDO");
    private final NotificacaoRepository notificacaoRepository;
    private final EntityManager entityManager;

    public NotificationService(NotificacaoRepository notificacaoRepository, EntityManager entityManager) {
        this.notificacaoRepository = notificacaoRepository;
        this.entityManager = entityManager;
    }

    @Transactional
    public void processarEvento(HabitoEvent event) {
        if (event == null || event.getUsuarioId() == null || event.getHabitoId() == null
                || event.getEvento() == null || !TIPOS.contains(event.getEvento())
                || event.getNome() == null || event.getNome().isBlank() || event.getTimestamp() == null) {
            throw new IllegalArgumentException("Evento de hábito inválido");
        }

        UUID id = identificador(event);
        if (notificacaoRepository.existsById(id)) return;

        // A PK garante unicidade mesmo com consumidores concorrentes. Não fazer merge:
        // uma reentrega não pode sobrescrever o estado de leitura da notificação.
        entityManager.persist(new Notificacao(id, event.getUsuarioId(), gerarTitulo(event),
                gerarMensagem(event), event.getEvento()));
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

    private String gerarTitulo(HabitoEvent event) {
        String tipoEvento = event.getEvento().toUpperCase();

        return switch (tipoEvento) {
            case "CRIADO" -> "Novo Hábito Criado!";
            case "CONCLUIDO" -> "Parabéns! Hábito Concluído";
            case "ATUALIZADO" -> "Hábito Atualizado";
            case "DELETADO" -> "Hábito Removido";
            default -> "Atualização no seu Hábito";
        };
    }

    private String gerarMensagem(HabitoEvent event) {
        String nomeHabito = event.getNome() != null ? event.getNome() : "Sem nome";
        String tipoEvento = event.getEvento().toUpperCase();

        return switch (tipoEvento) {
            case "CRIADO" ->
                    String.format("Você acabou de criar o hábito <strong>%s</strong>! Vamos manter o foco?", nomeHabito);
            case "CONCLUIDO" ->
                    String.format("Incrível! Você concluiu <strong>%s</strong> hoje. Continue assim!", nomeHabito);
            case "ATUALIZADO" ->
                    String.format("O hábito <strong>%s</strong> foi atualizado com sucesso.", nomeHabito);
            case "DELETADO" ->
                    String.format("O hábito <strong>%s</strong> foi removido da sua lista.", nomeHabito);
            default ->
                    String.format("Algo aconteceu com seu hábito: %s", nomeHabito);
        };
    }
}
