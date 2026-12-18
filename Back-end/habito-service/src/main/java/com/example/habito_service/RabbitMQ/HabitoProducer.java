package com.example.habito_service.RabbitMQ;

import com.example.habito_service.dto.HabitoEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class HabitoProducer {
    private static final Logger log = LoggerFactory.getLogger(HabitoProducer.class);
    private final RabbitTemplate rabbitTemplate;
    private final Binding notificationBinding;

    public HabitoProducer(RabbitTemplate rabbitTemplate, Binding notificationBinding) {
        this.rabbitTemplate = rabbitTemplate;
        this.notificationBinding = notificationBinding;
    }

    // O hábito já foi salvo. Uma falha no broker não deve desfazer a operação.
    @TransactionalEventListener
    public void enviarNotificacao(HabitoEvent event) {
        try {
            rabbitTemplate.convertAndSend(notificationBinding.getExchange(),
                    notificationBinding.getRoutingKey(), event);
        } catch (AmqpException e) {
            log.warn("Falha ao publicar evento {} ({})", event.getEventoId(), e.getClass().getSimpleName());
        }
    }
}
