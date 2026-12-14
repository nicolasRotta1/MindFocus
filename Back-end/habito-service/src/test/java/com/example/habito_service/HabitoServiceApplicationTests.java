package com.example.habito_service;

import com.example.habito_service.Exception.GlobalExceptionHandler;
import com.example.habito_service.models.Usuario;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static org.assertj.core.api.Assertions.assertThat;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@SpringBootTest(properties = {
        "jwt.secret=${random.uuid}",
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
