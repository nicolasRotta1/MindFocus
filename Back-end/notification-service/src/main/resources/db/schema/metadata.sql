SELECT table_name, CONCAT('table ',engine,' ',table_collation) AS definition
FROM information_schema.tables WHERE table_schema=DATABASE()
UNION ALL
SELECT table_name, CONCAT_WS(' ', 'column',column_name,column_type,is_nullable,
    IFNULL(QUOTE(column_default),'NULL'),IFNULL(collation_name,'-'),extra,generation_expression)
FROM information_schema.columns WHERE table_schema=DATABASE()
UNION ALL
SELECT table_name, CONCAT_WS(' ', 'index',IF(index_name='PRIMARY','primary',IF(non_unique,'normal','unique')),
    index_type,is_visible,GROUP_CONCAT(CONCAT_WS(':',IFNULL(column_name,expression),
    IFNULL(sub_part,'full'),collation) ORDER BY seq_in_index))
FROM information_schema.statistics WHERE table_schema=DATABASE()
GROUP BY table_name,index_name,non_unique,index_type,is_visible
UNION ALL
SELECT k.table_name, CONCAT_WS(' ', 'fk',k.column_name,
    IF(k.referenced_table_schema=DATABASE(),'local',k.referenced_table_schema),
    k.referenced_table_name,k.referenced_column_name,r.update_rule,r.delete_rule)
FROM information_schema.key_column_usage k JOIN information_schema.referential_constraints r
ON r.constraint_schema=k.constraint_schema AND r.table_name=k.table_name AND r.constraint_name=k.constraint_name
WHERE k.table_schema=DATABASE() AND k.referenced_table_name IS NOT NULL
UNION ALL
SELECT table_name, CONCAT('check ',constraint_name)
FROM information_schema.table_constraints
WHERE table_schema=DATABASE() AND constraint_type='CHECK'
