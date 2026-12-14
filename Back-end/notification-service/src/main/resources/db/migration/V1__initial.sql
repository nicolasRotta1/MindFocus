CREATE TABLE IF NOT EXISTS `notificacoes` (
  `id` binary(16) NOT NULL,
  `criada_em` datetime(6) NOT NULL,
  `lida` bit(1) NOT NULL,
  `mensagem` text,
  `tipo` varchar(255) NOT NULL,
  `titulo` varchar(255) NOT NULL,
  `usuario_id` binary(16) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
