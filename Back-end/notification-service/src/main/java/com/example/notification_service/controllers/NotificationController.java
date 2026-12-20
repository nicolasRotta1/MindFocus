package com.example.notification_service.controllers;

import com.example.notification_service.models.Notificacao;
import com.example.notification_service.repositories.NotificacaoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificacaoRepository notificacaoRepository;

    public NotificationController(NotificacaoRepository notificacaoRepository) {
        this.notificacaoRepository = notificacaoRepository;
    }

    @GetMapping
    public ResponseEntity<List<Notificacao>> listNotifications(@AuthenticationPrincipal UUID usuarioId) {
        List<Notificacao> list = notificacaoRepository.findByUsuarioIdOrderByCriadaEmDesc(usuarioId);
        return ResponseEntity.ok(list);
    }

    @GetMapping("/unread/count")
    public ResponseEntity<Long> unreadCount(@AuthenticationPrincipal UUID usuarioId) {
        long count = notificacaoRepository.countByUsuarioIdAndLidaFalse(usuarioId);
        return ResponseEntity.ok(count);
    }

    @GetMapping("/{notificacaoId}")
    public ResponseEntity<Notificacao> getNotification(
            @PathVariable UUID notificacaoId, @AuthenticationPrincipal UUID usuarioId) {
        Optional<Notificacao> opt = notificacaoRepository.findById(notificacaoId);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Notificacao notificacao = opt.get();
        if (!notificacao.getUsuarioId().equals(usuarioId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(notificacao);
    }

    @PutMapping("/{notificacaoId}/read")
    public ResponseEntity<Void> markRead(
            @PathVariable UUID notificacaoId, @AuthenticationPrincipal UUID usuarioId) {
        Optional<Notificacao> opt = notificacaoRepository.findById(notificacaoId);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Notificacao notificacao = opt.get();
        if (!notificacao.getUsuarioId().equals(usuarioId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        notificacao.setLida(true);
        notificacaoRepository.save(notificacao);
        return ResponseEntity.ok().build();
    }
}
