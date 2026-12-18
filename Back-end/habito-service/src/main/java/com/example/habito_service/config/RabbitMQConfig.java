package com.example.habito_service.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;

@Configuration
public class RabbitMQConfig {

    @Bean
    public Jackson2JsonMessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean
    public TopicExchange eventExchange(@Value("${mindfocus.rabbitmq.exchange}") String name) {
        return new TopicExchange(name, true, false);
    }

    // A mesma fila durável do consumidor, inclusive quando o produtor inicia primeiro.
    @Bean
    public Queue habitoEventsQueue(@Value("${mindfocus.rabbitmq.queues.listener-habito}") String name) {
        return QueueBuilder.durable(name).build();
    }

    @Bean
    public Binding notificationBinding(Queue habitoEventsQueue, TopicExchange eventExchange,
            @Value("${mindfocus.rabbitmq.routing-keys.notification}") String routingKey) {
        return BindingBuilder.bind(habitoEventsQueue).to(eventExchange).with(routingKey);
    }
}
