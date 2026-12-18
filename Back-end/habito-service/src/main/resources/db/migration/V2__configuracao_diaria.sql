ALTER TABLE habitos_concluidos
    ADD COLUMN tipo ENUM('QUANTITATIVO','SIM_NAO'),
    ADD COLUMN meta_valor DOUBLE,
    ADD COLUMN unidade VARCHAR(255);

-- Antes da V2, só a configuração atual do hábito estava disponível.
UPDATE habitos_concluidos c
JOIN habitos h ON h.id = c.habito_id
SET c.tipo = h.tipo, c.meta_valor = h.meta_valor, c.unidade = h.unidade;

ALTER TABLE habitos_concluidos
    MODIFY COLUMN tipo ENUM('QUANTITATIVO','SIM_NAO') NOT NULL;
