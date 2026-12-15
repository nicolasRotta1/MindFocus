package com.example.habito_service.models;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UpdateTimestamp;

import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.StatusHabito;
import com.example.habito_service.enums.TipoHabito;
import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

@Entity
@DynamicUpdate
@Table(name = "habitos")
public class Habito {

    @Id
    @GeneratedValue
    @Column(columnDefinition = "BINARY(16)")
    private UUID id;

    @NotBlank(message = "O nome do hábito não pode estar em branco")
    @Column(nullable = false)
    private String nome;

    @NotNull
    @Column(nullable = false)
    private Boolean concluido = false; // valor padrão ao criar

    @Enumerated(EnumType.STRING)
    @NotNull
    @Column(nullable = false)
    private TipoHabito tipo = TipoHabito.SIM_NAO;

    @Enumerated(EnumType.STRING)
    @NotNull
    @Column(nullable = false)
    private StatusHabito status = StatusHabito.PENDENTE;

    @Enumerated(EnumType.STRING)
    @NotNull
    @Column(nullable = false)
    private FrequenciaHabito frequencia = FrequenciaHabito.DIARIO;

    @ManyToOne
    @JoinColumn(name = "usuario_id", nullable = false)
    @JsonIgnore
    private Usuario usuario;

    @OneToMany(mappedBy = "habito", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @JsonIgnore
    private java.util.List<HabitoConcluido> concluidoList = new java.util.ArrayList<>();

    // Auditoria e timestamps
    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @UpdateTimestamp
    private LocalDateTime atualizadoEm;

    // Progresso do hábito (0-100%)
    @Column(nullable = false)
    private Integer progresso = 0;

    // Meta para hábitos quantitativos (por exemplo: 30 minutos, 10 páginas)
    @Column(nullable = true)
    private Double metaValor;

    @Column(nullable = true)
    private String unidade;

    // Construtores
    public Habito() {

    }

    public Habito(String nome, Boolean concluido, TipoHabito tipo, StatusHabito status,
                  FrequenciaHabito frequencia, Usuario usuario) {
        this.nome = nome;
        this.concluido = concluido;
        this.tipo = tipo;
        this.status = status;
        this.frequencia = frequencia;
        this.usuario = usuario;
        this.progresso = concluido ? 100 : 0;
    }

    // Getters e Setters
    public UUID getId() { return id; }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public Boolean getConcluido() {
        return concluido;
    }

    public void setConcluido(Boolean concluido) {
        this.concluido = concluido;
        this.progresso = concluido ? 100 : 0;
        if(concluido) this.status = StatusHabito.CONCLUIDO;
        else if(this.status == StatusHabito.CONCLUIDO) this.status = StatusHabito.PENDENTE;
    }

    public TipoHabito getTipo() {
        return tipo;
    }

    public void setTipo(TipoHabito tipo) {
        this.tipo = tipo;
    }

    public StatusHabito getStatus() {
        return status;
    }

    public void setStatus(StatusHabito status) {
        this.status = status;
        this.concluido = status == StatusHabito.CONCLUIDO;
        this.progresso = this.concluido ? 100 : progresso;
    }

    public FrequenciaHabito getFrequencia() {
        return frequencia;
    }

    public void setFrequencia(FrequenciaHabito frequencia) {
        this.frequencia = frequencia;
    }

    public Usuario getUsuario() {
        return usuario;
    }

    public void setUsuario(Usuario usuario) {
        this.usuario = usuario;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }

    public Integer getProgresso() {
        return progresso;
    }

    public void setProgresso(Integer progresso) {
        this.progresso = progresso;
    }

    public void recalcularProgresso(LocalDate dia) {
        HabitoConcluido registro = concluidoList.stream()
                .filter(item -> dia.equals(item.getDate()))
                .findFirst().orElse(null);
        if (registro == null || tipo == TipoHabito.SIM_NAO) {
            setConcluido(registro != null);
            return;
        }
        atualizarProgressoQuantitativo(registro.getValor());
    }

    public void atualizarProgressoQuantitativo(Double valor) {
        if (valor == null || valor <= 0 || metaValor == null || metaValor <= 0) {
            setConcluido(false);
            return;
        }
        setConcluido(valor >= metaValor);
        if (!concluido) progresso = (int) Math.round(valor / metaValor * 100);
    }

    public Double getMetaValor() {
        return metaValor;
    }

    public void setMetaValor(Double metaValor) {
        this.metaValor = metaValor;
    }

    public String getUnidade() {
        return unidade;
    }

    public void setUnidade(String unidade) {
        this.unidade = unidade;
    }

    public void setCriadoEm(LocalDateTime criadoEm) {
        this.criadoEm = criadoEm;
    }

    public void setAtualizadoEm(LocalDateTime atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }

    @Override
    public String toString() {
        return "Habito{" +
                "id=" + id +
                ", nome='" + nome + '\'' +
                ", concluido=" + concluido +
                ", tipo=" + tipo +
                ", status=" + status +
                ", frequencia=" + frequencia +
                ", progresso=" + progresso +
                ", criadoEm=" + criadoEm +
                ", atualizadoEm=" + atualizadoEm +
                '}';
    }
}
