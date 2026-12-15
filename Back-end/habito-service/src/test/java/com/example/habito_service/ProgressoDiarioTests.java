package com.example.habito_service;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.Habito;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ProgressoDiarioTests {
    private final LocalDate hoje = LocalDate.of(2026, 12, 15);
    private final Habito habito = new Habito();

    @Test
    void corrigeOMesmoRegistroSemContarParciaisNaSequencia() {
        habito.setTipo(TipoHabito.QUANTITATIVO);
        habito.setMetaValor(10.0);
        habito.registrar(hoje.minusDays(2), 4.0);
        habito.registrar(hoje.minusDays(1), 10.0);
        var registro = habito.registrar(hoje, 9.99);
        assertThat(registro.percentual()).isEqualTo(99);
        assertThat(habito.sequencia(hoje)).isZero();
        assertThat(habito.registrar(hoje, 12.0)).isSameAs(registro);
        assertThat(registro.getValor()).isEqualTo(12.0);
        assertThat(registro.percentual()).isEqualTo(100);
        assertThat(habito.sequencia(hoje)).isEqualTo(2);
        habito.registrar(hoje, 4.0);
        assertThat(habito.datasConcluidas()).containsExactly(hoje.minusDays(1));
        habito.desfazer(hoje);
        habito.desfazer(hoje);
        assertThat(habito.registroEm(hoje)).isEmpty();
        assertThat(habito.registros()).hasSize(2);
    }

    @Test
    void rejeitaValoresInvalidosAntesDeCriarRegistro() {
        assertThatIllegalArgumentException().isThrownBy(() -> habito.registrar(hoje, 1.0));
        habito.setTipo(TipoHabito.QUANTITATIVO);
        habito.setMetaValor(3.0);
        for (Double valor : new Double[]{null, -1.0, Double.NaN, Double.POSITIVE_INFINITY}) {
            assertThatIllegalArgumentException().isThrownBy(() -> habito.registrar(hoje, valor));
        }
        assertThat(habito.registros()).isEmpty();
        assertThat(habito.registrar(hoje, 0.0).atingiuMeta()).isFalse();
    }

    @Test
    void simNaoContaUmaVezPorDia() {
        habito.registrar(hoje.minusDays(1), null);
        habito.registrar(hoje, null);
        habito.registrar(hoje, null);
        assertThat(habito.registros()).hasSize(2);
        assertThat(habito.sequencia(hoje)).isEqualTo(2);
        habito.desfazer(hoje);
        assertThat(habito.sequencia(hoje)).isZero();
        assertThat(habito.datasConcluidas()).containsExactly(hoje.minusDays(1));
    }
}
