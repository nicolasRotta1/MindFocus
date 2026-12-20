package com.example.habito_service.services;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.example.habito_service.dto.HabitoEvent;
import com.example.habito_service.dto.HabitoRequest;
import com.example.habito_service.dto.HabitoResponse;
import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.StatusHabito;
import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.Habito;
import com.example.habito_service.models.Usuario;
import com.example.habito_service.repositories.HabitoConcluidoRepository;
import com.example.habito_service.repositories.HabitoConcluidoRepository.RegistroHoje;
import com.example.habito_service.repositories.HabitoConcluidoRepository.TotaisHabito;
import com.example.habito_service.repositories.HabitoRepository;
import com.example.habito_service.specification.HabitoSpecification;

import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HabitoService {

    private final HabitoRepository habitoRepository;
    private final HabitoConcluidoRepository registros;
    private final UsuarioService usuarioService;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;

    public HabitoService(HabitoRepository habitoRepository, HabitoConcluidoRepository registros,
                         UsuarioService usuarioService,
                         ApplicationEventPublisher eventos, Clock clock) {
        this.registros = registros;
        this.clock = clock;
        this.habitoRepository = habitoRepository;
        this.usuarioService = usuarioService;
        this.eventos = eventos;
    }

    @Transactional
    public HabitoResponse criarHabito(HabitoRequest dto) {
        Usuario usuario = usuarioService.buscarUsuarioLogado();
        Habito habito = new Habito();
        habito.setUsuario(usuario);
        LocalDateTime agora = LocalDateTime.now(clock);
        habito.setCriadoEm(agora);
        aplicarConfiguracao(habito, dto, agora.toLocalDate());
        habito.setAtualizadoEm(agora);
        Habito salvo = habitoRepository.save(habito);

        notificar(salvo, "CRIADO", agora);
        return HabitoResponse.fromEntity(salvo, agora.toLocalDate());
    }

    @Transactional(readOnly = true)
    public List<HabitoResponse> listarHabitosDoUsuario(
            String nome,
            TipoHabito tipo,
            StatusHabito status,
            FrequenciaHabito frequencia,
            Boolean concluido,
            LocalDateTime criadoEmInicio,
            LocalDateTime criadoEmFim,
            LocalDateTime atualizadoEmInicio,
            LocalDateTime atualizadoEmFim
    ) {
        UUID usuarioId = usuarioService.idUsuarioLogado();

        Specification<Habito> spec = HabitoSpecification.comFiltros(
                nome, tipo, frequencia,
                criadoEmInicio, criadoEmFim,
                atualizadoEmInicio, atualizadoEmFim,
                usuarioId
        );

        LocalDate hoje = LocalDate.now(clock);
        var habitos = habitoRepository.findAll(spec);
        if (habitos.isEmpty()) return List.of();

        var doPeriodo = registros.registrosHoje(usuarioId, hoje).stream()
                .collect(Collectors.toMap(RegistroHoje::getHabitoId, RegistroHoje::getRegistro));
        var sequencias = registros.totaisPorHabito(usuarioId, hoje, hoje.with(DayOfWeek.MONDAY),
                hoje.with(DayOfWeek.SUNDAY)).stream()
                .collect(Collectors.toMap(TotaisHabito::getHabitoId, TotaisHabito::getSequencia));

        return habitos.stream()
                .map(h -> HabitoResponse.fromEntity(h, hoje, Optional.ofNullable(doPeriodo.get(h.getId())),
                        sequencias.getOrDefault(h.getId(), 0)))
                .filter(h -> status == null || h.status() == status)
                .filter(h -> concluido == null || h.concluido() == concluido)
                .toList();
    }

    @Transactional(readOnly = true)
    public HabitoResponse consultarHabito(UUID id) {
        return HabitoResponse.fromEntity(buscarPorId(id), LocalDate.now(clock));
    }

    // Retorna hábito por ID (valida usuário dono)
    public Habito buscarPorId(UUID id) {
        UUID usuarioId = usuarioService.buscarUsuarioLogado().getId();

        return habitoRepository.findByIdAndUsuarioId(id, usuarioId)
                .orElseThrow(() -> new HabitoNotFoundException("Hábito não encontrado para este usuário"));
    }

    // Serializa edições e registros do mesmo hábito, mesmo antes de existir um registro do período.
    public Habito buscarParaAtualizar(UUID id, String revisao) {
        UUID usuarioId = usuarioService.buscarUsuarioLogado().getId();
        Habito habito = habitoRepository.findForUpdateByIdAndUsuarioId(id, usuarioId)
                .orElseThrow(() -> new HabitoNotFoundException("Hábito não encontrado para este usuário"));

        // O dia pode virar enquanto aguardamos o bloqueio. Ler o relógio uma vez, após obtê-lo.
        LocalDateTime agora = LocalDateTime.now(clock);
        if (revisao == null || revisao.isBlank()) {
            throw new ResponseStatusException(HttpStatus.PRECONDITION_REQUIRED,
                    "Consulte a revisão do hábito antes de alterar.");
        }
        if (!habito.revisao(agora.toLocalDate()).equals(revisao)) {
            throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED,
                    "O hábito ou o dia mudou. Confira os dados atuais antes de tentar novamente.");
        }
        habito.marcarAlteracao(agora);
        return habito;
    }

    private void aplicarConfiguracao(Habito habito, HabitoRequest dto, LocalDate hoje) {
        habito.setNome(dto.nome().strip());
        if (dto.tipo() != null) habito.setTipo(dto.tipo());
        habito.alterarFrequencia(dto.frequencia(), hoje);

        if (habito.getTipo() == TipoHabito.SIM_NAO) {
            habito.setMetaValor(null);
            habito.setUnidade(null);
            return;
        }

        if (dto.metaValor() != null) habito.setMetaValor(dto.metaValor());
        if (habito.getMetaValor() == null || !Double.isFinite(habito.getMetaValor())) {
            throw new IllegalArgumentException("Informe a meta do hábito quantitativo.");
        }
        if (dto.unidade() != null) {
            habito.setUnidade(dto.unidade().isBlank() ? null : dto.unidade().strip());
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public HabitoResponse atualizarHabito(UUID id, HabitoRequest dto, String revisao, boolean descartarRegistroHoje) {
        Habito habito = buscarParaAtualizar(id, revisao);
        LocalDateTime agora = habito.getAtualizadoEm();
        LocalDate hoje = agora.toLocalDate();
        aplicarConfiguracao(habito, dto, hoje);
        if (habito.registroIncompativel(hoje)) {
            if (!descartarRegistroHoje) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Para mudar o tipo ou a unidade, confirme a remoção do registro do período atual.");
            }
            habito.desfazer(hoje);
        } else {
            habito.recalcularProgresso(hoje);
        }
        habitoRepository.flush();

        notificar(habito, "ATUALIZADO", agora);
        return HabitoResponse.fromEntity(habito, agora.toLocalDate());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deletarHabito(UUID id, String revisao) {
        Habito habito = buscarParaAtualizar(id, revisao);
        habitoRepository.delete(habito);
        notificar(habito, "DELETADO", habito.getAtualizadoEm());
    }

    private void notificar(Habito habito, String acao, LocalDateTime agora) {
        Usuario usuario = habito.getUsuario();
        eventos.publishEvent(new HabitoEvent(habito.getId(), habito.getNome(), usuario.getEmail(),
                usuario.getId(), acao, agora));
    }

    // Exceção lançada quando hábito não é encontrado
    public static class HabitoNotFoundException extends RuntimeException {
        public HabitoNotFoundException(String message) {
            super(message);
        }
    }
}
