package com.example.habito_service.models;

import com.example.habito_service.enums.TipoHabito;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "habitos_concluidos", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"habito_id", "date"})
})
public class HabitoConcluido {

    @Id
    @GeneratedValue
    @Column(columnDefinition = "BINARY(16)", nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "habito_id", nullable = false)
    private Habito habito;

    // O fechamento identifica o período, inclusive enquanto ele ainda está aberto.
    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Column(name = "valor")
    private Double valor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoHabito tipo;
    private Double metaValor;
    private String unidade;

    protected HabitoConcluido() {}

    HabitoConcluido(Habito habito, LocalDate date) {
        this.habito = habito;
        this.date = date;
    }

    public UUID getId() { return id; }
    public LocalDate getDate() { return date; }
    public Double getValor() { return valor; }
    void mudarFechamento(LocalDate fim) { this.date = fim; }
    void setValor(Double valor) { this.valor = valor; }

    public TipoHabito getTipo() { return tipo; }
    public Double getMetaValor() { return metaValor; }
    public String getUnidade() { return unidade; }

    void copiarConfiguracao() {
        tipo = habito.getTipo();
        metaValor = habito.getMetaValor();
        unidade = habito.getUnidade();
    }

    public boolean atingiuMeta() {
        return tipo == TipoHabito.SIM_NAO
                || (valor != null && metaValor != null && metaValor > 0 && valor >= metaValor);
    }

    public int percentual() {
        if (atingiuMeta()) return 100;
        if (valor == null || valor <= 0 || metaValor == null || metaValor <= 0) return 0;
        // 99,9% ainda é parcial, mesmo que o arredondamento resulte em 100.
        return (int) Math.min(99, Math.round(valor / metaValor * 100));
    }
}
