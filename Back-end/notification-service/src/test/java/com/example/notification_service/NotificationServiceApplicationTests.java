package com.example.notification_service;

import org.junit.jupiter.api.Test;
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
@SpringBootTest
class NotificationServiceApplicationTests {

    @Container
    @ServiceConnection
    static final MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.0");

    @Container
    @ServiceConnection
    static final RabbitMQContainer rabbit = new RabbitMQContainer("rabbitmq:3-management-alpine");

    @Test
    void contextLoads(@Autowired JdbcTemplate jdbc, @Autowired RabbitTemplate amqp,
                      @Autowired Queue habitoCreatedListenerQueue) {
        assertThat(jdbc.queryForObject("SELECT DATABASE()", String.class)).isEqualTo(mysql.getDatabaseName());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM notificacoes", Long.class)).isZero();
        assertThat(amqp.getConnectionFactory().getPort()).isEqualTo(rabbit.getAmqpPort());
        Integer messages = amqp.execute(channel ->
                channel.queueDeclarePassive(habitoCreatedListenerQueue.getName()).getMessageCount());
        assertThat(messages).isZero();
    }
}
