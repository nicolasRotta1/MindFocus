package com.example.notification_service.config;

import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.List;
import java.util.Set;

@Configuration
public class SchemaMigrationConfig {
    private static final Set<String> OWN = Set.of("notificacoes");
    private static final Set<String> PEER = Set.of("usuarios", "habitos", "habitos_concluidos");
    private static final String HISTORY = "flyway_notification_history";
    private static final String PEER_HISTORY = "flyway_habito_history";

    @Bean
    FlywayMigrationStrategy migrateRecognizedSchema(
            @Value("${mindfocus.schema-contracts:classpath:/db/schema/}") Resource contracts) throws IOException {
        String metadata = new ClassPathResource("db/schema/metadata.sql").getContentAsString(StandardCharsets.UTF_8);
        return flyway -> {
            var config = flyway.getConfiguration();
            if (!HISTORY.equals(config.getTable()) || !config.isValidateOnMigrate()
                    || !"0".equals(config.getBaselineVersion().getVersion())) {
                throw new IllegalStateException("Configuração incompatível com o histórico " + HISTORY);
            }
            // Os dois históricos têm locks independentes. Serializar também o reconhecimento do banco.
            try (var connection = config.getDataSource().getConnection()) {
                var db = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
                String key = db.queryForObject("SELECT SHA2(CONCAT('mindfocus:', DATABASE()), 256)", String.class);
                if (!Integer.valueOf(1).equals(db.queryForObject("SELECT GET_LOCK(?, 90)", Integer.class, key))) {
                    throw new IllegalStateException("Tempo esgotado ao aguardar a migração do banco");
                }
                try {
                    verify(db, flyway, metadata, contracts, false);
                    flyway.migrate();
                    verify(db, flyway, metadata, contracts, true);
                } finally {
                    db.queryForObject("SELECT RELEASE_LOCK(?)", Integer.class, key);
                }
            } catch (SQLException e) {
                throw new IllegalStateException("Falha ao acessar o banco de migração", e);
            } catch (IOException e) {
                throw new UncheckedIOException("Contrato de esquema indisponível", e);
            }
        };
    }

    private void verify(JdbcTemplate db, Flyway flyway, String metadata, Resource contracts, boolean migrated)
            throws IOException {
        var tables = db.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()", String.class);
        for (String name : tables) {
            if (!OWN.contains(name) && !PEER.contains(name) && !HISTORY.equals(name) && !PEER_HISTORY.equals(name)) {
                throw new IllegalStateException("Destino desconhecido. Confira o banco antes de migrar.");
            }
        }
        var actual = db.query(metadata, (row, index) -> row.getString(1) + " " + row.getString(2).stripTrailing());
        var v1 = contract(contracts, "1");
        boolean peerInstalled = tables.contains(PEER_HISTORY);
        if (peerInstalled || PEER.stream().anyMatch(tables::contains)) {
            // Cada serviço valida seus checksums. Só admitir extensões do outro
            // se houver uma versão posterior aplicada e nenhuma falha registrada.
            var versions = peerInstalled ? db.queryForList(
                    "SELECT IF(success, version, 'FAILED') FROM " + PEER_HISTORY +
                    " WHERE success = 0 OR type = 'SQL'", String.class) : List.<String>of();
            if (peerInstalled && (!versions.contains("1") || versions.contains("FAILED"))) {
                throw new IllegalStateException("Histórico incompleto ou com falha em " + PEER_HISTORY);
            }
            compare(PEER, v1, actual, versions.size() > 1, "1");
        }
        boolean installed = tables.contains(HISTORY);
        if (!migrated && !installed && OWN.stream().noneMatch(tables::contains)) return;
        String version = "1";
        if (installed || migrated) {
            var current = flyway.info().current();
            if (current == null || current.getVersion() == null || !current.getState().isApplied()
                    || current.getState().isFailed() || current.getVersion().getVersion().equals("0")) {
                throw new IllegalStateException("Histórico incompleto ou com falha em " + HISTORY);
            }
            version = current.getVersion().getVersion();
        }
        compare(OWN, version.equals("1") ? v1 : contract(contracts, version), actual, false, version);
    }

    private List<String> contract(Resource directory, String version) throws IOException {
        if (!version.matches("[0-9]+(\\.[0-9]+)*")) throw new IllegalStateException("Versão desconhecida");
        return directory.createRelative("V" + version + ".txt").getContentAsString(StandardCharsets.UTF_8)
                .lines().filter(line -> !line.isBlank()).toList();
    }

    private void compare(Set<String> tables, List<String> expected, List<String> actual,
                         boolean additive, String version) {
        for (String table : tables) {
            var required = expected.stream().filter(line -> line.startsWith(table + " ")).sorted().toList();
            var found = actual.stream().filter(line -> line.startsWith(table + " ")).sorted().toList();
            if (required.isEmpty() || !(additive ? found.containsAll(required) : found.equals(required))) {
                throw new IllegalStateException("Estrutura incompatível com V" + version + " na tabela " + table);
            }
        }
    }
}
