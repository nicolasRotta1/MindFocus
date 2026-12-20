-- Preserva o estado de conclusão dos hábitos gravados com o status antigo.
UPDATE habitos
SET status = CASE WHEN concluido = 1 THEN 'CONCLUIDO' ELSE 'PENDENTE' END
WHERE status = 'ATRASADO';

ALTER TABLE habitos MODIFY COLUMN status ENUM('CONCLUIDO', 'PENDENTE') NOT NULL;
