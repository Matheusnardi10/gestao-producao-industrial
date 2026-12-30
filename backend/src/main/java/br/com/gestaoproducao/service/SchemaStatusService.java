package br.com.gestaoproducao.service;

import java.util.List;
import org.flywaydb.core.Flyway;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
@Profile("postgres")
public class SchemaStatusService {
    private static final List<String> EXPECTED = List.of(
        "apontamentos", "apuracoes", "auditoria", "manutencoes", "maquinas", "operadores",
        "ordem_eventos", "ordens_producao", "paradas", "perfis_acesso", "produtos", "setores", "usuarios");
    private final JdbcTemplate jdbc;
    private final Flyway flyway;

    public SchemaStatusService(JdbcTemplate jdbc, Flyway flyway) {
        this.jdbc = jdbc;
        this.flyway = flyway;
    }

    public record SchemaStatus(String status, String migration, int tableCount,
                               List<String> tables, List<String> missing, String storage) {}

    public SchemaStatus check() {
        var current = flyway.info().current();
        var existing = jdbc.queryForList(
            "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'",
            String.class);
        var tables = EXPECTED.stream().filter(existing::contains).toList();
        var missing = EXPECTED.stream().filter(name -> !existing.contains(name)).toList();
        return new SchemaStatus(missing.isEmpty() && current != null ? "UP" : "INCOMPLETE",
            current == null ? null : current.getVersion().getVersion(), tables.size(), tables, missing, "postgres");
    }
}
