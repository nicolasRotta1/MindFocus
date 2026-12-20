-- A revisão deve mudar mesmo em duas gravações no mesmo instante.
ALTER TABLE habitos ADD COLUMN versao BIGINT NOT NULL DEFAULT 0;

ALTER TABLE habitos_concluidos MODIFY COLUMN habito_id BINARY(16) NOT NULL;
