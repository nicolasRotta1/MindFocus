package com.example.habito_service.services;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.example.habito_service.dto.HabitoStats;
import com.example.habito_service.dto.ProgressHistoryDTO;
import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.models.Habito;
import com.example.habito_service.models.HabitoConcluido;
import com.example.habito_service.repositories.HabitoConcluidoRepository;
import com.example.habito_service.repositories.HabitoRepository;

@Service
public class HabitoConcluidoService {
    private static final int MAX_DIAS_HISTORICO = 3660;

    private final HabitoService habitos;
    private final HabitoRepository repository;
    private final HabitoConcluidoRepository registros;
    private final UsuarioService usuarios;
    private final Clock clock;

    public HabitoConcluidoService(HabitoService habitos, HabitoRepository repository,
                                  HabitoConcluidoRepository registros, UsuarioService usuarios, Clock clock) {
        this.registros = registros;
        this.clock = clock;
        this.habitos = habitos;
        this.repository = repository;
        this.usuarios = usuarios;
    }

    public record RegistroPeriodo(UUID conclusaoId, LocalDate data, Double valor, int progresso,
                                 boolean concluido, int streakAtual, String mensagem) {}

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RegistroPeriodo registrarHoje(UUID id, Double valor, String revisao) {
        Habito habito = habitos.buscarParaAtualizar(id, revisao);
        LocalDate hoje = habito.getAtualizadoEm().toLocalDate();
        var registro = habito.registrar(hoje, valor);
        repository.flush();
        return new RegistroPeriodo(registro.getId(), hoje, registro.getValor(), registro.percentual(),
                registro.atingiuMeta(), habito.sequencia(hoje),
                registro.atingiuMeta() ? "Meta do período concluída!" : "Progresso registrado.");
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void desfazerHoje(UUID id, String revisao) {
        Habito habito = habitos.buscarParaAtualizar(id, revisao);
        habito.desfazer(habito.getAtualizadoEm().toLocalDate());
    }

    public boolean concluidoHoje(UUID id) {
        LocalDate hoje = LocalDate.now(clock);
        return !getHistory(id, hoje, hoje, hoje).isEmpty();
    }

    private void validarPeriodo(LocalDate inicio, LocalDate fim, LocalDate hoje) {
        if (inicio.getYear() < 1000 || fim.isAfter(hoje) || inicio.isAfter(fim)
                || ChronoUnit.DAYS.between(inicio, fim) >= MAX_DIAS_HISTORICO) {
            throw new IllegalArgumentException("Período de histórico inválido.");
        }
    }

    // O fechamento de uma semana pode cair no próximo mês.
    private LocalDate limiteConsulta(LocalDate fim, LocalDate hoje) {
        if (!fim.equals(hoje)) return fim;
        LocalDate domingo = hoje.with(DayOfWeek.SUNDAY);
        LocalDate ultimo = hoje.with(TemporalAdjusters.lastDayOfMonth());
        return domingo.isAfter(ultimo) ? domingo : ultimo;
    }

    private LocalDate referencia(LocalDate fechamento, LocalDate hoje) {
        return fechamento.isAfter(hoje) ? hoje : fechamento;
    }

    public List<LocalDate> getHistory(UUID id, LocalDate inicio, LocalDate fim) {
        return getHistory(id, inicio, fim, LocalDate.now(clock));
    }

    private List<LocalDate> getHistory(UUID id, LocalDate inicio, LocalDate fim, LocalDate hoje) {
        validarPeriodo(inicio, fim, hoje);
        habitos.buscarPorId(id);
        return registros.findByHabitoIdAndDateBetweenOrderByDate(id, inicio, limiteConsulta(fim, hoje))
                .stream().filter(HabitoConcluido::atingiuMeta)
                .map(r -> referencia(r.getDate(), hoje)).toList();
    }

    @Transactional(readOnly = true)
    public HabitoStats habitoStats(UUID id) {
        Habito habito = habitos.buscarPorId(id);
        LocalDate hoje = LocalDate.now(clock);
        LocalDate inicioMes = hoje.withDayOfMonth(1);
        var datas = habito.datasConcluidas().stream().map(d -> referencia(d, hoje)).sorted().toList();
        long noMes = datas.stream().filter(d -> !d.isBefore(inicioMes)).count();
        return new HabitoStats(id, habito.getNome(), habito.sequencia(hoje), datas.contains(hoje),
                datas.size(), noMes, datas, hoje);
    }

    @Transactional(readOnly = true)
    public Historico<ProgressHistoryDTO> getProgressHistory(UUID id, LocalDate inicio, LocalDate fim) {
        var agora = ZonedDateTime.now(clock);
        var hoje = agora.toLocalDate();
        validarPeriodo(inicio, fim, hoje);
        var previstos = new HashMap<LocalDate, FrequenciaHabito>();
        habitos.buscarPorId(id).paraCadaMeta(inicio, fim, hoje, previstos::put);
        Map<LocalDate, HabitoConcluido> porDia = new HashMap<>();
        for (var registro : registros.findByHabitoIdAndDateBetweenOrderByDate(id, inicio, limiteConsulta(fim, hoje))) {
            porDia.put(referencia(registro.getDate(), hoje), registro);
        }
        List<ProgressHistoryDTO> dias = new ArrayList<>();
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            dias.add(ProgressHistoryDTO.doDia(dia, previstos.get(dia), porDia.get(dia)));
        }
        return new Historico<>(id, new Periodo(inicio, fim), dias, hoje, msAteProximoDia(agora));
    }

    private long msAteProximoDia(ZonedDateTime agora) {
        var amanha = agora.toLocalDate().plusDays(1).atStartOfDay(agora.getZone());
        return Math.max(1, Duration.between(agora, amanha).toMillis());
    }

    public record Resumo(UUID usuarioId, int totalHabitos, long concluidosHoje, long concluidosSemana,
                         int percentualHoje, int streakAtual, LocalDate dataConsulta, long msAteProximoDia) {}

    @Transactional(readOnly = true)
    public Resumo resumo() {
        UUID usuarioId = usuarios.idUsuarioLogado();
        int total = repository.countByUsuarioId(usuarioId);
        var agora = ZonedDateTime.now(clock);
        var hoje = agora.toLocalDate();
        long dia = 0;
        long semana = 0;
        int sequencia = 0;
        for (var habito : registros.totaisPorHabito(usuarioId, hoje, hoje.with(DayOfWeek.MONDAY),
                hoje.with(DayOfWeek.SUNDAY))) {
            if (habito.getSequencia() > 0) dia++;
            semana += habito.getSemana();
            sequencia = Math.max(sequencia, habito.getSequencia());
        }
        return new Resumo(usuarioId, total, dia, semana, percentual(dia, total), sequencia, hoje, msAteProximoDia(agora));
    }

    public record ResumoDia(LocalDate data, int concluidos, int totalHabitos, int percentual, int comProgresso) {}
    public record Periodo(LocalDate de, LocalDate ate) {}
    public record Historico<T>(UUID habitoId, Periodo periodo, List<T> historico,
                               LocalDate dataConsulta, long msAteProximoDia) {}

    @Transactional(readOnly = true)
    public Historico<ResumoDia> historicoDashboard(LocalDate inicio, LocalDate fim) {
        var agora = ZonedDateTime.now(clock);
        var hoje = agora.toLocalDate();
        if (inicio == null && fim == null) {
            fim = hoje;
            inicio = fim.minusDays(30);
        } else if (inicio == null || fim == null) {
            throw new IllegalArgumentException("Informe as duas datas do período.");
        }
        validarPeriodo(inicio, fim, hoje);
        UUID usuarioId = usuarios.idUsuarioLogado();
        Map<LocalDate, Integer> previstas = new HashMap<>();
        for (var habito : repository.calendarioDoUsuario(usuarioId)) {
            habito.paraCadaMeta(inicio, fim, hoje, (data, frequencia) -> previstas.merge(data, 1, Integer::sum));
        }
        Map<LocalDate, Integer> totais = new HashMap<>();
        Map<LocalDate, Integer> comProgresso = new HashMap<>();
        for (var item : registros.totaisPorDia(usuarioId, inicio, limiteConsulta(fim, hoje))) {
            var data = referencia(item.getDia(), hoje);
            totais.merge(data, item.getConcluidos(), Integer::sum);
            comProgresso.merge(data, item.getComProgresso(), Integer::sum);
        }
        List<ResumoDia> dias = new ArrayList<>();
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            int total = previstas.getOrDefault(dia, 0);
            int concluidos = totais.getOrDefault(dia, 0);
            dias.add(new ResumoDia(dia, concluidos, total, percentual(concluidos, total),
                    comProgresso.getOrDefault(dia, 0)));
        }
        return new Historico<>(null, new Periodo(inicio, fim), dias, hoje, msAteProximoDia(agora));
    }

    private int percentual(long realizados, int total) {
        return total == 0 ? 0 : (int) (realizados * 100 / total);
    }
}
