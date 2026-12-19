package com.example.notification_service;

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
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
        "jwt.secret=${random.value}",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.properties.hibernate.hbm2ddl.halt_on_error=true"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY, connection = EmbeddedDatabaseConnection.H2)
class NotificationServiceApplicationTests {

    @TestConfiguration(proxyBeanMethods = false)
    static class InMemoryRabbit {
        @Bean
        CachingConnectionFactory rabbitConnectionFactory() {
            return new CachingConnectionFactory(new MockConnectionFactory());
        }
    }

    @Test
    void contextLoads(@Autowired JdbcTemplate jdbc, @Autowired RabbitTemplate amqp,
                      @Autowired Queue habitoCreatedListenerQueue) {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM notificacoes", Long.class)).isZero();
        Integer messages = amqp.execute(channel ->
                channel.queueDeclarePassive(habitoCreatedListenerQueue.getName()).getMessageCount());
        assertThat(messages).isZero();
    }
}
