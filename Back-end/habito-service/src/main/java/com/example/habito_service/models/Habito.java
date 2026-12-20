package com.example.habito_service.models;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.stream.Collectors;

import org.hibernate.annotations.DynamicUpdate;

import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.StatusHabito;
import com.example.habito_service.enums.TipoHabito;
import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.MapKeyColumn;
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

    // Nulo até a primeira troca. Cada entrada anterior vale até o início da próxima.
    private LocalDate frequenciaDesde;

    @ElementCollection
    @CollectionTable(name = "frequencias_anteriores", joinColumns = @JoinColumn(name = "habito_id"))
    @MapKeyColumn(name = "inicio")
    @Enumerated(EnumType.STRING)
    @Column(name = "frequencia", nullable = false)
    private Map<LocalDate, FrequenciaHabito> frequenciasAnteriores = new HashMap<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = false)
    @JsonIgnore
    private Usuario usuario;

    @OneToMany(mappedBy = "habito", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonIgnore
    private java.util.List<HabitoConcluido> concluidoList = new java.util.ArrayList<>();

    // Auditoria e timestamps
    @Column(nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    private LocalDateTime atualizadoEm;

    @Column(nullable = false)
    private long versao;

    public String revisao(LocalDate dia) {
        return "\"" + id + ":" + dia + ":" + versao + "\"";
    }

    public void marcarAlteracao(LocalDateTime agora) {
        atualizadoEm = agora;
        versao++;
    }

    // Progresso do hábito (0-100%)
    @Column(nullable = false)
    private Integer progresso = 0;

    // Meta para hábitos quantitativos (por exemplo: 30 minutos, 10 páginas)
    @Column(nullable = true)
    private Double metaValor;

    @Column(nullable = true)
    private String unidade;

    public Optional<HabitoConcluido> registroEm(LocalDate dia) {
        LocalDate fim = frequencia.fim(dia);
        return concluidoList.stream().filter(item -> fim.equals(item.getDate())).findFirst();
    }

    public HabitoConcluido registrar(LocalDate dia, Double valor) {
        if (tipo == TipoHabito.QUANTITATIVO) {
            if (valor == null || !Double.isFinite(valor) || valor < 0 || metaValor == null || metaValor <= 0) {
                throw new IllegalArgumentException("Informe um valor não negativo e uma meta positiva.");
            }
        } else if (valor != null) {
            throw new IllegalArgumentException("Hábitos sim/não não recebem valor.");
        }

        HabitoConcluido registro = registroEm(dia).orElseGet(() -> {
            var novo = new HabitoConcluido(this, frequencia.fim(dia));
            concluidoList.add(novo);
            return novo;
        });
        registro.setValor(valor);
        recalcularProgresso(dia);
        return registro;
    }

    public void desfazer(LocalDate dia) {
        registroEm(dia).ifPresent(concluidoList::remove);
        recalcularProgresso(dia);
    }

    public boolean registroIncompativel(LocalDate dia) {
        return registroEm(dia).filter(r -> r.getTipo() != tipo || !Objects.equals(r.getUnidade(), unidade)).isPresent();
    }

    // Mantém as colunas de resumo sincronizadas na mesma transação do registro.
    public void recalcularProgresso(LocalDate dia) {
        var registro = registroEm(dia);
        registro.ifPresent(HabitoConcluido::copiarConfiguracao);
        progresso = registro.map(HabitoConcluido::percentual).orElse(0);
        concluido = registro.filter(HabitoConcluido::atingiuMeta).isPresent();
        status = concluido ? StatusHabito.CONCLUIDO : StatusHabito.PENDENTE;
    }

    public List<HabitoConcluido> registros() {
        return List.copyOf(concluidoList);
    }

    public Set<LocalDate> datasConcluidas() {
        return concluidoList.stream().filter(HabitoConcluido::atingiuMeta)
                .map(HabitoConcluido::getDate).collect(Collectors.toSet());
    }

    public int sequencia(LocalDate hoje) {
        var datas = datasConcluidas();
        int periodos = 0;
        LocalDate fim = frequencia.fim(hoje);
        while ((frequenciaDesde == null || !fim.isBefore(frequenciaDesde)) && datas.contains(fim)) {
            periodos++;
            fim = frequencia.inicio(fim).minusDays(1);
        }
        return periodos;
    }

    public UUID getId() { return id; }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public TipoHabito getTipo() {
        return tipo;
    }

    public void setTipo(TipoHabito tipo) {
        this.tipo = tipo;
    }

    public FrequenciaHabito getFrequencia() {
        return frequencia;
    }

    private LocalDate inicioFrequencia() {
        return frequenciaDesde == null ? criadoEm.toLocalDate() : frequenciaDesde;
    }

    public LocalDate inicioPeriodo(LocalDate dia) {
        var inicio = frequencia.inicio(dia);
        return inicio.isBefore(inicioFrequencia()) ? inicioFrequencia() : inicio;
    }

    public void alterarFrequencia(FrequenciaHabito nova, LocalDate hoje) {
        if (nova == null || nova == frequencia) return;
        if (id == null && concluidoList.isEmpty()) {
            frequencia = nova;
            return;
        }
        LocalDate inicio = inicioFrequencia();
        if (inicio.isBefore(hoje)) frequenciasAnteriores.put(inicio, frequencia);
        // A mesma linha acompanha a troca. Nenhum período encerrado é reaberto.
        registroEm(hoje).ifPresent(registro -> registro.mudarFechamento(nova.fim(hoje)));
        frequencia = nova;
        frequenciaDesde = hoje;
    }

    // Cada ciclo fechado entra na data de fechamento. Apenas o ciclo aberto aparece em hoje.
    public void paraCadaMeta(LocalDate inicio, LocalDate fim, LocalDate hoje,
                             BiConsumer<LocalDate, FrequenciaHabito> contar) {
        var calendario = new TreeMap<>(frequenciasAnteriores);
        calendario.put(inicioFrequencia(), frequencia);
        for (var faixa : calendario.entrySet()) {
            LocalDate desde = faixa.getKey();
            if (desde.isAfter(fim)) break;
            LocalDate proxima = calendario.higherKey(desde);
            if (proxima != null && !proxima.isAfter(inicio)) continue;

            FrequenciaHabito regra = faixa.getValue();
            LocalDate dia = inicio.isAfter(desde) ? inicio : desde;
            while (!dia.isAfter(fim)) {
                LocalDate fechamento = regra.fim(dia);
                LocalDate referencia = fechamento.isAfter(hoje) ? hoje : fechamento;
                if (referencia.isAfter(fim) || (proxima != null && !referencia.isBefore(proxima))) break;
                contar.accept(referencia, regra);
                dia = fechamento.plusDays(1);
            }
        }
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
