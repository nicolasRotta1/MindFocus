package com.example.habito_service.services;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import com.example.habito_service.RabbitMQ.HabitoProducer;
import com.example.habito_service.dto.HabitoEvent;
import com.example.habito_service.dto.HabitoRequest;
import com.example.habito_service.dto.HabitoResponse;
import com.example.habito_service.enums.FrequenciaHabito;
import com.example.habito_service.enums.StatusHabito;
import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.Habito;
import com.example.habito_service.models.Usuario;
import com.example.habito_service.repositories.HabitoRepository;
import com.example.habito_service.specification.HabitoSpecification;

import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HabitoService {

    private final HabitoRepository habitoRepository;
    private final UsuarioService usuarioService;
    private final HabitoProducer habitoProducer;

    public HabitoService(HabitoRepository habitoRepository,
                         UsuarioService usuarioService,
                         HabitoProducer habitoProducer) {
        this.habitoRepository = habitoRepository;
        this.usuarioService = usuarioService;
        this.habitoProducer = habitoProducer;
    }

    // Cria e salva um novo hábito
    public HabitoResponse criarHabito(HabitoRequest dto) {
        Usuario usuario = usuarioService.buscarUsuarioLogado();
        Habito habito = new Habito();
        habito.setUsuario(usuario);
        aplicarConfiguracao(habito, dto);

        Habito salvo = habitoRepository.save(habito);

        // Criar evento
        HabitoEvent event = new HabitoEvent(salvo.getId(), salvo.getNome(), usuario.getEmail(), usuario.getId(),
                "CRIADO", LocalDateTime.now());

        habitoProducer.enviarHabitoCriado(event);
        habitoProducer.enviarNotificacao(event);

        return HabitoResponse.fromEntity(salvo);
    }

    // Lista hábitos do usuário com filtros opcionais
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
        UUID usuarioId = usuarioService.buscarUsuarioLogado().getId();

        Specification<Habito> spec = HabitoSpecification.comFiltros(
                nome, tipo, frequencia,
                criadoEmInicio, criadoEmFim,
                atualizadoEmInicio, atualizadoEmFim,
                usuarioId
        );

        return habitoRepository.findAll(spec)
                .stream()
                .map(HabitoResponse::fromEntity)
                .filter(h -> status == null || h.status() == status)
                .filter(h -> concluido == null || h.concluido() == concluido)
                .collect(Collectors.toList());
    }

    // Retorna hábito por ID (valida usuário dono)
    public Habito buscarPorId(UUID id) {
        UUID usuarioId = usuarioService.buscarUsuarioLogado().getId();

        return habitoRepository.findByIdAndUsuarioId(id, usuarioId)
                .orElseThrow(() -> new HabitoNotFoundException("Hábito não encontrado para este usuário"));
    }

    // Serializa edições e registros do mesmo hábito, mesmo antes de existir uma linha do dia.
    public Habito buscarParaAtualizar(UUID id) {
        UUID usuarioId = usuarioService.buscarUsuarioLogado().getId();
        return habitoRepository.findForUpdateByIdAndUsuarioId(id, usuarioId)
                .orElseThrow(() -> new HabitoNotFoundException("Hábito não encontrado para este usuário"));
    }

    private void aplicarConfiguracao(Habito habito, HabitoRequest dto) {
        habito.setNome(dto.nome().strip());
        if (dto.tipo() != null) habito.setTipo(dto.tipo());
        if (dto.frequencia() != null) habito.setFrequencia(dto.frequencia());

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
    public HabitoResponse atualizarHabito(UUID id, HabitoRequest dto) {
        Habito habito = buscarParaAtualizar(id);
        TipoHabito tipoAnterior = habito.getTipo();
        Double metaAnterior = habito.getMetaValor();

        aplicarConfiguracao(habito, dto);
        if (tipoAnterior != habito.getTipo() || !Objects.equals(metaAnterior, habito.getMetaValor())) {
            habito.recalcularProgresso(LocalDate.now());
        }
        habitoRepository.flush();

        // Criar evento de atualização
        HabitoEvent event = new HabitoEvent(
                habito.getId(),
                habito.getNome(),
                habito.getUsuario().getEmail(),
                habito.getUsuario().getId(),
                "ATUALIZADO",
                LocalDateTime.now()
        );
        habitoProducer.enviarHabitoCriado(event);
        habitoProducer.enviarNotificacao(event);

        return HabitoResponse.fromEntity(habito);
    }

    // Remove hábito do usuário
    public void deletarHabito(UUID id) {
        Habito habito = buscarPorId(id);
        habitoRepository.delete(habito);

        // Criar evento de deleção
        HabitoEvent event = new HabitoEvent(
                habito.getId(),
                habito.getNome(),
                habito.getUsuario().getEmail(),
                habito.getUsuario().getId(),
                "DELETADO",
                LocalDateTime.now()
        );
        habitoProducer.enviarHabitoCriado(event); // ou criar "enviarHabitoDeletado"
        habitoProducer.enviarNotificacao(event);
    }


    // Exceção lançada quando hábito não é encontrado
    public static class HabitoNotFoundException extends RuntimeException {
        public HabitoNotFoundException(String message) {
            super(message);
        }
    }
}
