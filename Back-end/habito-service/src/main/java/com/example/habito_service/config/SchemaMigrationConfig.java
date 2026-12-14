package com.example.habito_service.config;

import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.charset.StandardCharsets;
import java.util.List;

@Configuration
public class SchemaMigrationConfig {
    private static final List<String> TABLES = List.of("usuarios", "habitos", "habitos_concluidos");

    @Bean
    FlywayMigrationStrategy migrateRecognizedSchema() throws java.io.IOException {
        String initial = new ClassPathResource("db/migration/V1__initial.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        return flyway -> {
            var config = flyway.getConfiguration();
            var jdbc = new JdbcTemplate(config.getDataSource());
            var existing = jdbc.queryForList(
                    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()", String.class);

            // A versão zero permite que o outro serviço já tenha criado suas tabelas.
            // Só aceitamos um conjunto próprio vazio ou exatamente igual à V1.
            if (existing.contains(config.getTable()) || TABLES.stream().anyMatch(existing::contains)) {
                for (String table : TABLES) {
                    if (!existing.contains(table)) {
                        throw new IllegalStateException("Esquema incompleto. Falta a tabela " + table);
                    }
                    String ddl = jdbc.queryForObject("SHOW CREATE TABLE `" + table + "`",
                            (row, index) -> row.getString(2));
                    String expected = ddl.replaceFirst("CREATE TABLE ", "CREATE TABLE IF NOT EXISTS ") + ";";
                    if (!initial.replace("\r", "").contains(expected)) {
                        throw new IllegalStateException("Estrutura incompatível com V1 na tabela " + table);
                    }
                }
            }
            flyway.migrate();
        };
    }
}
