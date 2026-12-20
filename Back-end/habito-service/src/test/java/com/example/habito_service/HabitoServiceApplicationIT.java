package com.example.habito_service;

import com.example.habito_service.dto.HabitoEvent;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.containers.RabbitMQContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest(properties = {
        "jwt.secret=${random.value}",
        "spring.rabbitmq.ssl.enabled=false",
        "spring.rabbitmq.virtual-host=/"
})
class HabitoServiceApplicationIT {

    @Container
    @ServiceConnection
    static final MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.0");

    @Container
    @ServiceConnection
    static final RabbitMQContainer rabbit = new RabbitMQContainer("rabbitmq:3-management-alpine");

    @Test
    void publicaSomenteDepoisDoCommit(@Autowired TransactionTemplate transacao,
            @Autowired ApplicationEventPublisher eventos, @Autowired RabbitTemplate amqp,
            @Autowired Queue habitoEventsQueue, @Autowired ObjectMapper mapper) throws Exception {
        var evento = new HabitoEvent(UUID.randomUUID(), "Ler", UUID.randomUUID(),
                "CRIADO", LocalDateTime.now());
        transacao.executeWithoutResult(status -> {
            eventos.publishEvent(evento);
            status.setRollbackOnly();
        });
        String fila = habitoEventsQueue.getName();
        assertThat(amqp.receive(fila, 250)).isNull();
        transacao.executeWithoutResult(status -> eventos.publishEvent(evento));
        var mensagem = amqp.receive(fila, 5000);
        assertThat(mensagem).isNotNull();
        var json = mapper.readTree(mensagem.getBody());
        assertThat(json.get("eventoId").asText()).isEqualTo(evento.eventoId().toString());
        assertThat(json.get("versao").asInt()).isEqualTo(1);
        assertThat(json.has("userEmail")).isFalse();
        assertThat(amqp.receive(fila, 250)).isNull();
    }

    @Test
    void contextLoads(@Autowired JdbcTemplate jdbc, @Autowired RabbitTemplate amqp,
                      @Autowired Queue habitoEventsQueue) {
        assertThat(jdbc.queryForObject("SELECT DATABASE()", String.class)).isEqualTo(mysql.getDatabaseName());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios", Long.class)).isZero();
        assertThat(amqp.getConnectionFactory().getPort()).isEqualTo(rabbit.getAmqpPort());
        Integer messages = amqp.execute(channel ->
                channel.queueDeclarePassive(habitoEventsQueue.getName()).getMessageCount());
        assertThat(messages).isZero();
    }
}
