package com.example.habito_service;

import com.example.habito_service.Exception.GlobalExceptionHandler;
import org.springframework.context.ApplicationEventPublisher;
import com.example.habito_service.dto.HabitoRequest;
import com.example.habito_service.dto.ProgressHistoryDTO;
import com.example.habito_service.enums.StatusHabito;
import com.example.habito_service.enums.TipoHabito;
import com.example.habito_service.models.Usuario;
import com.example.habito_service.repositories.HabitoConcluidoRepository;
import com.example.habito_service.repositories.HabitoRepository;
import com.example.habito_service.services.HabitoService;
import com.example.habito_service.services.HabitoConcluidoService;
import com.example.habito_service.services.UsuarioService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import com.auth0.jwt.JWT;
import com.example.habito_service.repositories.SessaoRepository;
import com.example.habito_service.repositories.UsuarioRepository;
import com.example.habito_service.security.TokenService;
import com.github.fridujo.rabbitmq.mock.MockConnectionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.EmbeddedDatabaseConnection;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.springframework.web.server.ResponseStatusException;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@SpringBootTest(properties = {
        "jwt.secret=${random.value}",
        "jwt.expiration-hours=-48",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.properties.hibernate.hbm2ddl.halt_on_error=true"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY, connection = EmbeddedDatabaseConnection.H2)
class HabitoServiceApplicationTests {

    @TestConfiguration(proxyBeanMethods = false)
    static class InMemoryRabbit {
        @Bean
        CachingConnectionFactory rabbitConnectionFactory() {
            return new CachingConnectionFactory(new MockConnectionFactory());
        }
    }

    @Test
    @Transactional
    void expiredSessionReturnsUnauthorized(@Autowired MockMvc mvc, @Autowired UsuarioRepository usuarios,
                                           @Autowired TokenService tokens) throws Exception {
        var user = usuarios.save(new Usuario("Teste", "expirado@example.test", null, "inativo"));
        String expired = tokens.generateToken(user);
        mvc.perform(get("/api/usuarios/atual").header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Sessão inválida ou expirada."));
    }

    @ParameterizedTest
    @ValueSource(strings = {"America/Sao_Paulo", "UTC"})
    @Transactional
    void loginsNoMesmoSegundoSaoIndependentesEExpiramNoLimite(String fuso,
            @Autowired UsuarioRepository usuarios, @Autowired SessaoRepository sessoes) {
        var usuario = usuarios.save(new Usuario("Teste", "sessoes@example.test", null, "inativo"));
        var inicio = Instant.parse("2027-01-01T02:59:59Z");
        var fim = inicio.plus(24, ChronoUnit.HOURS);
        var chave = UUID.randomUUID().toString();
        var zona = ZoneId.of(fuso);
        var tokens = new TokenService(chave, "teste", 24, Clock.fixed(inicio, zona), sessoes);
        String primeiro = tokens.generateToken(usuario);
        String segundo = tokens.generateToken(usuario);
        var jwt = JWT.decode(primeiro);
        assertThat(jwt.getIssuedAtAsInstant()).isEqualTo(inicio);
        assertThat(jwt.getExpiresAtAsInstant()).isEqualTo(fim);
        assertThat(jwt.getId()).isNotBlank().isNotEqualTo(JWT.decode(segundo).getId());
        assertThat(jwt.getClaims()).doesNotContainKeys("email", "telefone");

        tokens.revogar(tokens.validateToken(primeiro).orElseThrow());
        assertThat(tokens.validateToken(primeiro)).isEmpty();
        var antes = new TokenService(chave, "teste", 24, Clock.fixed(fim.minusSeconds(1), zona), sessoes);
        assertThat(antes.validateToken(segundo).orElseThrow().usuarioId()).isEqualTo(usuario.getId());
        var limite = new TokenService(chave, "teste", 24, Clock.fixed(fim, zona), sessoes);
        assertThat(limite.validateToken(segundo)).isEmpty();
        assertThat(sessoes.count()).isOne();
        var nova = limite.generateToken(usuario);
        assertThat(limite.validateToken(nova)).isPresent();
        assertThat(sessoes.count()).isOne();
    }

    @ParameterizedTest
    @CsvSource({"America/Sao_Paulo, 2027-01-01T03:00:00Z", "UTC, 2027-01-01T00:00:00Z"})
    @Transactional
    void preservaHistoricoNaViradaDoMes(String fuso, Instant meiaNoite,
            @Autowired UsuarioRepository contas, @Autowired HabitoRepository repo,
            @Autowired HabitoConcluidoRepository registros, @Autowired EntityManager em) {
        var usuarios = mock(UsuarioService.class);
        var produtor = mock(ApplicationEventPublisher.class);
        var usuario = contas.save(new Usuario("Teste", "datas@example.test", null, "inativo"));
        when(usuarios.buscarUsuarioLogado()).thenReturn(usuario);
        when(usuarios.idUsuarioLogado()).thenReturn(usuario.getId());
        var ontem = LocalDate.of(2026, 12, 31);
        var hoje = ontem.plusDays(1);
        var antes = Clock.fixed(meiaNoite.minusSeconds(1), ZoneId.of(fuso));
        var cadastro = new HabitoService(repo, registros, usuarios, produtor, antes);
        var progresso = new HabitoConcluidoService(cadastro, repo, registros, usuarios, antes);
        var criado = cadastro.criarHabito(new HabitoRequest("Ler", TipoHabito.QUANTITATIVO, null, 10.0, "páginas"));
        var id = criado.id();
        assertThat(criado.criadoEm().toLocalDate()).isEqualTo(ontem);
        assertThat(progresso.registrarHoje(id, 10.0, criado.revisao()).data()).isEqualTo(ontem);
        assertThat(progresso.habitoStats(id).concluidasEsteMes()).isOne();
        var revisaoOntem = cadastro.consultarHabito(id).revisao();
        em.clear();

        var depois = Clock.fixed(meiaNoite, ZoneId.of(fuso));
        var habitos = new HabitoService(repo, registros, usuarios, produtor, depois);
        var diario = new HabitoConcluidoService(habitos, repo, registros, usuarios, depois);
        var pendente = habitos.consultarHabito(id);
        assertThat(pendente.dataConsulta()).isEqualTo(hoje);
        assertThat(pendente.concluido()).isFalse();
        assertThat(pendente.progresso()).isZero();
        assertThat(pendente.valorHoje()).isNull();
        assertThat(diario.resumo().concluidosHoje()).isZero();
        assertThat(diario.habitoStats(id).concluidasEsteMes()).isZero();
        assertThatThrownBy(() -> diario.registrarHoje(id, 4.0, revisaoOntem))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(412));
        assertThat(habitos.consultarHabito(id)).isEqualTo(pendente);
        assertThat(diario.registrarHoje(id, 10.0, pendente.revisao()).streakAtual()).isEqualTo(2);
        var editado = habitos.atualizarHabito(id, new HabitoRequest("Ler", null, null, 20.0, "páginas"),
                habitos.consultarHabito(id).revisao(), false);
        assertThat(editado.progresso()).isEqualTo(50);
        em.clear();

        var anterior = new ProgressHistoryDTO(ontem, 100, 10.0, TipoHabito.QUANTITATIVO, 10.0, "páginas");
        assertThat(diario.getProgressHistory(id, ontem, hoje)).containsExactly(anterior,
                new ProgressHistoryDTO(hoje, 50, 10.0, TipoHabito.QUANTITATIVO, 20.0, "páginas"));
        assertThat(diario.habitoStats(id).historico()).containsExactly(ontem);
        var simples = habitos.atualizarHabito(id, new HabitoRequest("Ler", TipoHabito.SIM_NAO, null, null, null),
                editado.revisao(), true);
        em.clear();
        assertThat(diario.getProgressHistory(id, ontem, hoje)).containsExactly(anterior,
                ProgressHistoryDTO.doDia(hoje, null));
        diario.registrarHoje(id, null, simples.revisao());
        assertThat(diario.getProgressHistory(id, ontem, hoje)).containsExactly(anterior,
                new ProgressHistoryDTO(hoje, 100, null, TipoHabito.SIM_NAO, null, null));
        diario.desfazerHoje(id, habitos.consultarHabito(id).revisao());
        assertThat(diario.getHistory(id, ontem, hoje)).containsExactly(ontem);
    }

    @Test
    @Transactional
    void trocarTipoNaoReaproveitaPaginasComoHoras(@Autowired UsuarioRepository contas,
            @Autowired HabitoRepository repo, @Autowired HabitoConcluidoRepository registros,
            @Autowired EntityManager em) {
        var usuarios = mock(UsuarioService.class);
        when(usuarios.buscarUsuarioLogado()).thenReturn(
                contas.save(new Usuario("Teste", "unidades@example.test", null, "inativo")));
        var clock = Clock.fixed(Instant.parse("2027-01-06T12:00:00Z"), ZoneId.of("UTC"));
        var habitos = new HabitoService(repo, registros, usuarios, mock(ApplicationEventPublisher.class), clock);
        var diario = new HabitoConcluidoService(habitos, repo, registros, usuarios, clock);
        var criado = habitos.criarHabito(new HabitoRequest("Ler", TipoHabito.QUANTITATIVO, null, 10.0, "páginas"));
        var id = criado.id();
        diario.registrarHoje(id, 4.0, criado.revisao());
        var parcial = habitos.consultarHabito(id);
        assertThat(parcial.progresso()).isEqualTo(40);
        assertThat(parcial.revisao()).isNotEqualTo(criado.revisao());

        var simples = habitos.atualizarHabito(id,
                new HabitoRequest("Ler", TipoHabito.SIM_NAO, null, null, null), parcial.revisao(), true);
        assertThat(simples.registradoHoje()).isFalse();
        habitos.atualizarHabito(id,
                new HabitoRequest("Ler", TipoHabito.QUANTITATIVO, null, 3.0, "horas"), simples.revisao(), false);
        em.clear();

        var horas = habitos.consultarHabito(id);
        assertThat(horas.unidade()).isEqualTo("horas");
        assertThat(horas.valorHoje()).isNull();
        assertThat(horas.registradoHoje()).isFalse();
        assertThat(horas.progresso()).isZero();
        assertThat(horas.concluido()).isFalse();
    }

    @Test
    @Transactional
    void dashboardSeparaUsuariosEContaAteAPrimeiraLacuna(
            @Autowired UsuarioRepository contas, @Autowired HabitoRepository repo,
            @Autowired HabitoConcluidoRepository registros, @Autowired EntityManager em) {
        var usuarios = mock(UsuarioService.class);
        var clock = Clock.fixed(Instant.parse("2027-01-06T12:00:00Z"), ZoneId.of("UTC"));
        var hoje = LocalDate.now(clock); // quarta-feira
        var habitos = new HabitoService(repo, registros, usuarios, mock(ApplicationEventPublisher.class), clock);
        var diario = new HabitoConcluidoService(habitos, repo, registros, usuarios, clock);
        var usuario = contas.save(new Usuario("Teste", "lista@example.test", null, "inativo"));
        var outro = contas.save(new Usuario("Outro", "outro@example.test", null, "inativo"));
        var pedido = new HabitoRequest("Ler", TipoHabito.QUANTITATIVO, null, 10.0, "páginas");
        when(usuarios.buscarUsuarioLogado()).thenReturn(outro);
        var externo = habitos.criarHabito(pedido);
        diario.registrarHoje(externo.id(), 10.0, externo.revisao());
        when(usuarios.buscarUsuarioLogado()).thenReturn(usuario);
        when(usuarios.idUsuarioLogado()).thenReturn(usuario.getId());
        assertThat(diario.resumo().totalHabitos()).isZero();
        assertThat(diario.resumo().concluidosHoje()).isZero();

        var leitura = habitos.buscarPorId(habitos.criarHabito(pedido).id());
        leitura.registrar(hoje.minusDays(42), 10.0);
        leitura.registrar(hoje.minusDays(41), 9.99);
        for (int i = 40; i >= 0; i--) leitura.registrar(hoje.minusDays(i), 10.0);
        var caminhada = habitos.buscarPorId(habitos.criarHabito(
                new HabitoRequest("Caminhar", TipoHabito.SIM_NAO, null, null, null)).id());
        caminhada.registrar(hoje.minusDays(1), null);
        em.flush();
        em.clear();

        var lista = habitos.listarHabitosDoUsuario(null, null, StatusHabito.CONCLUIDO, null,
                true, null, null, null, null);
        assertThat(lista).singleElement().satisfies(item -> {
            assertThat(item.id()).isEqualTo(leitura.getId());
            assertThat(item.valorHoje()).isEqualTo(10.0);
            assertThat(item.streakAtual()).isEqualTo(41);
        });
        assertThat(diario.resumo()).isEqualTo(new HabitoConcluidoService.Resumo(
                usuario.getId(), 2, 1, 4, 50, 41, hoje));
        assertThat(diario.historicoDashboard(hoje.minusDays(1), hoje).historico()).containsExactly(
                new HabitoConcluidoService.ResumoDia(hoje.minusDays(1), 2, 2, 100),
                new HabitoConcluidoService.ResumoDia(hoje, 1, 2, 50));
        assertThat(diario.getHistory(leitura.getId(), hoje.minusDays(1), hoje))
                .containsExactly(hoje.minusDays(1), hoje);
        var util = em.getEntityManagerFactory().getPersistenceUnitUtil();
        assertThat(util.isLoaded(habitos.buscarPorId(leitura.getId()), "concluidoList")).isFalse();
    }

    @Test
    void unexpectedErrorsKeepInternalDetailsPrivate() {
        var response = new GlobalExceptionHandler().unexpected(new IllegalStateException("detalhe privado"));
        assertThat(response.getStatusCode().value()).isEqualTo(500);
        assertThat(response.getBody().message()).isEqualTo("Erro interno do servidor. Tente novamente.");
        assertThat(response.getBody().errors()).isEmpty();
    }

    @Test
    void contextLoads(@Autowired JdbcTemplate jdbc, @Autowired RabbitTemplate amqp,
                      @Autowired Queue habitoEventsQueue) {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios", Long.class)).isZero();
        Integer messages = amqp.execute(channel ->
                channel.queueDeclarePassive(habitoEventsQueue.getName()).getMessageCount());
        assertThat(messages).isZero();
    }
}
