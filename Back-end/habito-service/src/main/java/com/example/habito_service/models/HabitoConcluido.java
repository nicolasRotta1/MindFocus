package com.example.habito_service.models;

import com.example.habito_service.enums.TipoHabito;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Column(name = "valor")
    private Double valor;

    public HabitoConcluido() {}

    public HabitoConcluido(Habito habito, LocalDate date) {
        this.habito = habito;
        this.date = date;
    }

    public UUID getId() { return id; }
    public LocalDate getDate() { return date; }
    public Double getValor() { return valor; }
    void setValor(Double valor) { this.valor = valor; }

    public boolean atingiuMeta() {
        return habito.getTipo() == TipoHabito.SIM_NAO
                || (valor != null && habito.getMetaValor() != null && habito.getMetaValor() > 0
                    && valor >= habito.getMetaValor());
    }

    public int percentual() {
        if (atingiuMeta()) return 100;
        Double meta = habito.getMetaValor();
        if (valor == null || valor <= 0 || meta == null || meta <= 0) return 0;
        // 99,9% ainda é parcial, mesmo que o arredondamento resulte em 100.
        return (int) Math.min(99, Math.round(valor / meta * 100));
    }
}
