package com.example.notification_service.config;

import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.ImmediateRequeueAmqpException;
import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.config.RetryInterceptorBuilder;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.amqp.RabbitProperties;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitConfig {

    private static final Logger log = LoggerFactory.getLogger(RabbitConfig.class);

    @Value("${mindfocus.rabbitmq.exchange:mindfocus.event.exchange}")
    private String exchangeName;

    @Value("${mindfocus.rabbitmq.queues.listener-habito:habito.criado.listener.queue}")
    private String habitoListenerQueue;

    @Value("${mindfocus.rabbitmq.routing-keys.habito-criado:habito.criado}")
    private String habitoCriadoRoutingKey;

    /**
     * 1. Define o conversor JSON (Jackson). Essencial para desserializar o DTO (HabitoEvent)
     * enviado como JSON pelo microsserviço de Hábito.
     */
    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    /**
     * 2. Configura o RabbitTemplate com o conversor JSON.
     */
    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory) {
        RabbitTemplate template = new RabbitTemplate(connectionFactory);
        template.setMandatory(true);
        template.setMessageConverter(jsonMessageConverter());
        return template;
    }

    // --- Queues e Exchange ---

    /**
     * 3. Define a fila específica para ouvir eventos de Hábito.
     * Esta fila é exclusiva do Notification Service.
     */
    @Bean
    public Queue habitoCreatedListenerQueue() {
        // QueueBuilder.durable garante que a fila sobreviva ao restart do RabbitMQ.
        return QueueBuilder.durable(habitoListenerQueue).build();
    }

    /**
     * 4. Define o Exchange (Tópico) - o ponto central de roteamento de eventos.
     * Deve ser o mesmo nome usado pelo serviço de Hábito.
     */
    @Bean
    public TopicExchange eventExchange() {
        // Durable=true, AutoDelete=false
        return new TopicExchange(exchangeName, true, false);
    }

    /**
     * 5. Cria a ligação (Binding) entre a fila e o Exchange.
     * Isso garante que apenas as mensagens com a chave 'habito.criado' (usada no serviço
     * produtor) cheguem a esta fila de notificação.
     */
    @Bean
    public Binding habitoCreatedBinding(Queue habitoCreatedListenerQueue, TopicExchange eventExchange) {
        return BindingBuilder.bind(habitoCreatedListenerQueue)
                .to(eventExchange)
                .with(habitoCriadoRoutingKey);
    }

    @Bean
    public Queue habitoErrorQueue() {
        return QueueBuilder.durable(habitoListenerQueue + ".errors").build();
    }

    @Bean
    public SimpleRabbitListenerContainerFactory rabbitListenerContainerFactory(
            ConnectionFactory connectionFactory, RabbitProperties properties, RabbitTemplate template) {
        var factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connectionFactory);
        factory.setMessageConverter(jsonMessageConverter());
        factory.setConcurrentConsumers(3);
        factory.setMaxConcurrentConsumers(10);
        var retry = properties.getListener().getSimple().getRetry();
        factory.setAdviceChain(RetryInterceptorBuilder.stateless()
                .maxAttempts(retry.isEnabled() ? retry.getMaxAttempts() : 1)
                .backOffOptions(retry.getInitialInterval().toMillis(), retry.getMultiplier(),
                        retry.getMaxInterval().toMillis())
                .recoverer((message, cause) -> {
                    encaminharErro(template, message);
                    log.warn("Evento encaminhado para {} após falha de processamento ({})",
                            habitoErrorQueue().getName(), cause.getClass().getSimpleName());
                })
                .build());
        return factory;
    }

    // Não altera os argumentos da fila existente. Só liberar a entrega original
    // depois da confirmação de publicação e do roteamento para a fila de erros.
    private void encaminharErro(RabbitTemplate template, Message message) {
        var receipt = new CorrelationData();
        var copy = MessageBuilder.fromClonedMessage(message)
                .setDeliveryMode(MessageDeliveryMode.PERSISTENT).build();
        try {
            template.send("", habitoErrorQueue().getName(), copy, receipt);
            if (!receipt.getFuture().get(5, TimeUnit.SECONDS).isAck() || receipt.getReturned() != null) {
                throw new ImmediateRequeueAmqpException("Entrega na fila de erros não confirmada");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ImmediateRequeueAmqpException("Espera interrompida", e);
        } catch (ImmediateRequeueAmqpException e) {
            throw e;
        } catch (Exception e) {
            throw new ImmediateRequeueAmqpException("Fila de erros indisponível", e);
        }
    }
}
