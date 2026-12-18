package com.example.habito_service.services;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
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
import com.example.habito_service.repositories.HabitoRepository;

@Service
public class HabitoConcluidoService {
    private final HabitoService habitos;
    private final HabitoRepository repository;
    private final UsuarioService usuarios;
    private final Clock clock;

    public HabitoConcluidoService(HabitoService habitos, HabitoRepository repository,
                                  UsuarioService usuarios, Clock clock) {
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
        return habitos.buscarPorId(id).registroEm(LocalDate.now(clock)).filter(HabitoConcluido::atingiuMeta).isPresent();
    }

    public List<LocalDate> getHistory(UUID id, LocalDate inicio, LocalDate fim) {
        return habitos.buscarPorId(id).datasConcluidas().stream()
                .filter(d -> !d.isBefore(inicio) && !d.isAfter(fim)).sorted().toList();
    }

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
        Habito habito = habitos.buscarPorId(id);
        Map<LocalDate, HabitoConcluido> registros = new HashMap<>();
        for (var registro : habito.registros()) registros.put(registro.getDate(), registro);
        List<ProgressHistoryDTO> dias = new ArrayList<>();
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            dias.add(ProgressHistoryDTO.doDia(dia, registros.get(dia)));
        }
        return dias;
    }

    public record Resumo(UUID usuarioId, int totalHabitos, long concluidosHoje, long concluidosSemana,
                         int percentualHoje, int streakAtual, LocalDate dataConsulta) {}

    public Resumo resumo() {
        UUID usuarioId = usuarios.buscarUsuarioLogado().getId();
        var lista = repository.findByUsuarioId(usuarioId);
        LocalDate hoje = LocalDate.now(clock);
        LocalDate segunda = hoje.minusDays(hoje.getDayOfWeek().getValue() - 1);
        long dia = 0;
        long semana = 0;
        int sequencia = 0;
        for (var habito : lista) {
            var datas = habito.datasConcluidas();
            if (datas.contains(hoje)) dia++;
            semana += datas.stream().filter(d -> !d.isBefore(segunda) && !d.isAfter(hoje)).count();
            sequencia = Math.max(sequencia, habito.sequencia(hoje));
        }
        return new Resumo(usuarioId, lista.size(), dia, semana, percentual(dia, lista.size()), sequencia, hoje);
    }

    public record ResumoDia(LocalDate data, int concluidos, int totalHabitos, int percentual) {}

    public List<ResumoDia> historicoDashboard(LocalDate inicio, LocalDate fim) {
        var lista = repository.findByUsuarioId(usuarios.buscarUsuarioLogado().getId());
        Map<LocalDate, Integer> totais = new HashMap<>();
        for (var habito : lista) {
            for (var data : habito.datasConcluidas()) totais.merge(data, 1, Integer::sum);
        }
        List<ResumoDia> dias = new ArrayList<>();
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            int total = totais.getOrDefault(dia, 0);
            dias.add(new ResumoDia(dia, total, lista.size(), percentual(total, lista.size())));
        }
        return dias;
    }

    private int percentual(long realizados, int total) {
        return total == 0 ? 0 : (int) (realizados * 100 / total);
    }
}
