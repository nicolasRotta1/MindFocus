package com.example.habito_service.services;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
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

    public record RegistroDiario(UUID conclusaoId, LocalDate data, Double valor, int progresso,
                                 boolean concluido, int streakAtual, String mensagem) {}

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RegistroDiario registrarHoje(UUID id, Double valor) {
        Habito habito = habitos.buscarParaAtualizar(id);
        LocalDateTime agora = LocalDateTime.now(clock);
        LocalDate hoje = agora.toLocalDate();
        var registro = habito.registrar(hoje, valor);
        habito.setAtualizadoEm(agora);
        repository.flush();
        return new RegistroDiario(registro.getId(), hoje, registro.getValor(), registro.percentual(),
                registro.atingiuMeta(), habito.sequencia(hoje),
                registro.atingiuMeta() ? "Hábito concluído hoje com sucesso!" : "Progresso registrado.");
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void desfazerHoje(UUID id) {
        Habito habito = habitos.buscarParaAtualizar(id);
        LocalDateTime agora = LocalDateTime.now(clock);
        habito.desfazer(agora.toLocalDate());
        habito.setAtualizadoEm(agora);
    }

    public boolean concluidoHoje(UUID id) {
        LocalDate hoje = LocalDate.now(clock);
        return !getHistory(id, hoje, hoje).isEmpty();
    }

    private void validarPeriodo(LocalDate inicio, LocalDate fim) {
        if (inicio.getYear() < 1000 || fim.getYear() > 9999 || inicio.isAfter(fim)
                || ChronoUnit.DAYS.between(inicio, fim) >= MAX_DIAS_HISTORICO) {
            throw new IllegalArgumentException("Período de histórico inválido.");
        }
    }

    private List<HabitoConcluido> registrosNoPeriodo(UUID id, LocalDate inicio, LocalDate fim) {
        validarPeriodo(inicio, fim);
        habitos.buscarPorId(id);
        return registros.findByHabitoIdAndDateBetweenOrderByDate(id, inicio, fim);
    }

    public List<LocalDate> getHistory(UUID id, LocalDate inicio, LocalDate fim) {
        return registrosNoPeriodo(id, inicio, fim).stream().filter(HabitoConcluido::atingiuMeta)
                .map(HabitoConcluido::getDate).toList();
    }

    @Transactional(readOnly = true)
    public HabitoStats habitoStats(UUID id) {
        Habito habito = habitos.buscarPorId(id);
        LocalDate hoje = LocalDate.now(clock);
        LocalDate inicioMes = hoje.withDayOfMonth(1);
        var datas = habito.datasConcluidas().stream().filter(d -> !d.isAfter(hoje)).sorted().toList();
        long noMes = datas.stream().filter(d -> !d.isBefore(inicioMes)).count();
        return new HabitoStats(id, habito.getNome(), habito.sequencia(hoje), datas.contains(hoje),
                datas.size(), noMes, datas, hoje);
    }

    public List<ProgressHistoryDTO> getProgressHistory(UUID id, LocalDate inicio, LocalDate fim) {
        Map<LocalDate, HabitoConcluido> porDia = new HashMap<>();
        for (var registro : registrosNoPeriodo(id, inicio, fim)) porDia.put(registro.getDate(), registro);
        List<ProgressHistoryDTO> dias = new ArrayList<>();
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            dias.add(ProgressHistoryDTO.doDia(dia, porDia.get(dia)));
        }
        return dias;
    }

    public record Resumo(UUID usuarioId, int totalHabitos, long concluidosHoje, long concluidosSemana,
                         int percentualHoje, int streakAtual, LocalDate dataConsulta) {}

    @Transactional(readOnly = true)
    public Resumo resumo() {
        UUID usuarioId = usuarios.idUsuarioLogado();
        int total = repository.countByUsuarioId(usuarioId);
        LocalDate hoje = LocalDate.now(clock);
        long dia = 0;
        long semana = 0;
        int sequencia = 0;
        for (var habito : registros.totaisPorHabito(usuarioId, hoje, hoje.with(DayOfWeek.MONDAY))) {
            if (habito.getSequencia() > 0) dia++;
            semana += habito.getSemana();
            sequencia = Math.max(sequencia, habito.getSequencia());
        }
        return new Resumo(usuarioId, total, dia, semana, percentual(dia, total), sequencia, hoje);
    }

    public record ResumoDia(LocalDate data, int concluidos, int totalHabitos, int percentual) {}
    public record Periodo(LocalDate de, LocalDate ate) {}
    public record Historico(Periodo periodo, List<ResumoDia> historico) {}

    @Transactional(readOnly = true)
    public Historico historicoDashboard(LocalDate inicio, LocalDate fim) {
        if (inicio == null && fim == null) {
            fim = LocalDate.now(clock);
            inicio = fim.minusDays(30);
        } else if (inicio == null || fim == null) {
            throw new IllegalArgumentException("Informe as duas datas do período.");
        }
        validarPeriodo(inicio, fim);
        UUID usuarioId = usuarios.idUsuarioLogado();
        int total = repository.countByUsuarioId(usuarioId);
        Map<LocalDate, Integer> totais = new HashMap<>();
        for (var item : registros.totaisPorDia(usuarioId, inicio, fim)) {
            totais.put(item.getDia(), item.getTotal());
        }
        List<ResumoDia> dias = new ArrayList<>();
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            int concluidos = totais.getOrDefault(dia, 0);
            dias.add(new ResumoDia(dia, concluidos, total, percentual(concluidos, total)));
        }
        return new Historico(new Periodo(inicio, fim), dias);
    }

    private int percentual(long realizados, int total) {
        return total == 0 ? 0 : (int) (realizados * 100 / total);
    }
}
