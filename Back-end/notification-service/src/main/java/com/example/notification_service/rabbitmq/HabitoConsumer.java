package com.example.notification_service.rabbitmq;

import com.example.notification_service.dto.HabitoEvent;
import com.example.notification_service.services.NotificationService;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class HabitoConsumer {

    private final NotificationService notificationService;

    public HabitoConsumer(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @RabbitListener(queues = "${mindfocus.rabbitmq.queues.listener-habito:habito.criado.listener.queue}")
    public void receberEvento(HabitoEvent event) {
        notificationService.processarEvento(event);
    }
}
