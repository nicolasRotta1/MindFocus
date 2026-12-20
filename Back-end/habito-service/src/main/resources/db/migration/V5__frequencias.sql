ALTER TABLE habitos ADD COLUMN frequencia_desde DATE;

CREATE TABLE frequencias_anteriores (
    habito_id BINARY(16) NOT NULL,
    inicio DATE NOT NULL,
    frequencia ENUM('DIARIO','MENSAL','SEMANAL') NOT NULL,
    PRIMARY KEY (habito_id, inicio),
    CONSTRAINT fk_frequencia_habito FOREIGN KEY (habito_id) REFERENCES habitos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Até a V4 todos os registros eram diários. Preservar os anteriores ao último
-- e usar o último total como ponto de partida da frequência escolhida.
UPDATE habitos h
JOIN (SELECT habito_id, MAX(`date`) AS ultimo FROM habitos_concluidos GROUP BY habito_id) r
    ON r.habito_id = h.id
SET h.frequencia_desde = r.ultimo
WHERE h.frequencia <> 'DIARIO';

INSERT INTO frequencias_anteriores (habito_id, inicio, frequencia)
SELECT id, DATE(criado_em), 'DIARIO' FROM habitos
WHERE frequencia_desde > DATE(criado_em);

UPDATE habitos_concluidos r
JOIN habitos h ON h.id = r.habito_id AND r.`date` = h.frequencia_desde
SET r.`date` = CASE h.frequencia
    WHEN 'SEMANAL' THEN ADDDATE(r.`date`, 6 - WEEKDAY(r.`date`))
    WHEN 'MENSAL' THEN LAST_DAY(r.`date`)
    ELSE r.`date` END;
