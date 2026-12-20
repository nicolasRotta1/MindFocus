package com.example.notification_service.models;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notificacoes")
public class Notificacao {

    @Id
    @Column(columnDefinition = "BINARY(16)")
    private UUID id;

    @Column(nullable = false)
    private UUID usuarioId;

    @Column(nullable = false)
    private String titulo;

    @Column(columnDefinition = "TEXT")
    private String mensagem;

    @Column(nullable = false)
    private String tipo; // CRIADO, CONCLUIDO, ATUALIZADO, DELETADO

    @Column(nullable = false)
    private Boolean lida = false;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant criadaEm;

    protected Notificacao() {}

    public Notificacao(UUID eventoId, UUID usuarioId, String titulo, String mensagem, String tipo) {
        this.id = eventoId;
        this.usuarioId = usuarioId;
        this.titulo = titulo;
        this.mensagem = mensagem;
        this.tipo = tipo;
    }

    public UUID getId() {
        return id;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public String getTitulo() {
        return titulo;
    }

    public String getMensagem() {
        return mensagem;
    }

    public String getTipo() {
        return tipo;
    }

    public Boolean getLida() {
        return lida;
    }

    public void setLida(Boolean lida) {
        this.lida = lida;
    }

    public Instant getCriadaEm() {
        return criadaEm;
    }
}
