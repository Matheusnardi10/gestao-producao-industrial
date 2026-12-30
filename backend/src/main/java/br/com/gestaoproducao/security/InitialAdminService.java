package br.com.gestaoproducao.security;

import java.util.Locale;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Provisionamento inicial local. Não é exposto por nenhuma rota HTTP. */
@Service
@Profile("postgres")
public class InitialAdminService {
    private final JdbcTemplate jdbc;
    private final AccountPasswords passwords = new AccountPasswords();

    public InitialAdminService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public enum Result { CREATED, ALREADY_INITIALIZED }

    @Transactional
    public Result createIfEmpty(String username, String name, String password) {
        // Serializa o provisionamento inclusive entre processos. Nunca sobrescreve usuários.
        jdbc.execute("LOCK TABLE usuarios IN SHARE ROW EXCLUSIVE MODE");
        if (Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM usuarios)", Boolean.class))) {
            return Result.ALREADY_INITIALIZED;
        }
        String login = username == null ? "" : username.strip().toLowerCase(Locale.ROOT);
        String displayName = name == null ? "" : name.strip();
        if (!login.matches("[a-z0-9][a-z0-9._-]{2,63}")) {
            throw new IllegalArgumentException("Login inválido: use 3 a 64 caracteres (letras ASCII, números, ponto, hífen ou sublinhado).");
        }
        if (displayName.isBlank() || displayName.codePointCount(0, displayName.length()) > 120) {
            throw new IllegalArgumentException("Informe um nome com até 120 caracteres.");
        }
        String hash = passwords.hash(password);
        jdbc.update("INSERT INTO usuarios(id,username,name,password_hash,role_code,active) VALUES (?,?,?,?,?,true)",
                UUID.randomUUID(), login, displayName, hash, "ADMIN");
        return Result.CREATED;
    }
}
