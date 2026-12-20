-- O serviço de hábitos gerencia as sessões. Notificações apenas consulta a tabela.
CREATE TABLE sessoes (
    id BINARY(16) NOT NULL PRIMARY KEY,
    usuario_id BINARY(16) NOT NULL,
    expira_em BIGINT NOT NULL COMMENT 'Segundos desde a época Unix',
    INDEX idx_sessoes_expiracao (expira_em),
    CONSTRAINT fk_sessoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;
