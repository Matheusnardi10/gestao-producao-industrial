package br.com.gestaoproducao.security;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;

/** Authentication reads the existing V2 accounts without returning password hashes. */
@Service
@Profile("postgres")
public class AccountAccess {
    private final JdbcTemplate jdbc;
    private final AccountPasswords passwords = new AccountPasswords();
    // Unknown accounts also perform BCrypt verification, avoiding an obvious timing shortcut.
    private final String dummyHash = passwords.hash(UUID.randomUUID().toString());

    public AccountAccess(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record User(UUID id, String username, String name, String role) {}
    private record Stored(User user, String hash, boolean active) {
        @Override public String toString() { return "StoredAccount[redacted]"; }
    }
    private static final String SELECT = "SELECT id,username,name,role_code,password_hash,active FROM usuarios WHERE ";

    public User authenticate(String username, String password) {
        String normalized = username == null ? "" : username.strip().toLowerCase(Locale.ROOT);
        Optional<Stored> stored = find("username=?", normalized);
        boolean matches = passwords.matches(password, stored.map(Stored::hash).orElse(dummyHash));
        if (stored.isEmpty() || !matches || !stored.get().active()) {
            throw new BadCredentialsException("Credenciais inválidas.");
        }
        return stored.get().user();
    }

    public Optional<User> activeUser(UUID id) {
        return find("id=?", id).filter(Stored::active).map(Stored::user);
    }

    private Optional<Stored> find(String where, Object value) {
        // 'where' is an internal constant; values are JDBC parameters.
        return jdbc.query(SELECT + where, (rs, n) ->
            new Stored(new User(rs.getObject("id",UUID.class), rs.getString("username"),
                    rs.getString("name"), rs.getString("role_code")),
                    rs.getString("password_hash"), rs.getBoolean("active")), value)
            .stream().findFirst();
    }
}
