CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` binary(16) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `nome` varchar(255) NOT NULL,
  `senha` varchar(255) NOT NULL,
  `telefone` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKkfsp0s1tflm1cwlj8idhqsad0` (`email`),
  UNIQUE KEY `UKfxjwde537oroaygx8s5hehche` (`telefone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `habitos` (
  `id` binary(16) NOT NULL,
  `atualizado_em` datetime(6) DEFAULT NULL,
  `concluido` bit(1) NOT NULL,
  `criado_em` datetime(6) NOT NULL,
  `frequencia` enum('DIARIO','MENSAL','SEMANAL') NOT NULL,
  `meta_valor` double DEFAULT NULL,
  `nome` varchar(255) NOT NULL,
  `progresso` int NOT NULL,
  `status` enum('ATRASADO','CONCLUIDO','PENDENTE') NOT NULL,
  `tipo` enum('QUANTITATIVO','SIM_NAO') NOT NULL,
  `unidade` varchar(255) DEFAULT NULL,
  `usuario_id` binary(16) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKi1vtbp2amktgbkc1b1by1107o` (`usuario_id`),
  CONSTRAINT `FKi1vtbp2amktgbkc1b1by1107o` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `habitos_concluidos` (
  `id` binary(16) NOT NULL,
  `date` date NOT NULL,
  `habito_id` binary(16) DEFAULT NULL,
  `valor` double DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK5tutohnnh2tkf31o70vkx1ucg` (`habito_id`,`date`),
  CONSTRAINT `FKm5l002t2kybsagd4lmwtr8fvq` FOREIGN KEY (`habito_id`) REFERENCES `habitos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
