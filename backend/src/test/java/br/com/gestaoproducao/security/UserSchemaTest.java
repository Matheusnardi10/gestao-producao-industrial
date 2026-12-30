package br.com.gestaoproducao.security;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"app.seed=false","app.admin.bootstrap=false"})
@ActiveProfiles("postgres")
@EnabledIfEnvironmentVariable(named="RUN_POSTGRES_TESTS", matches="true")
class UserSchemaTest extends JwtTestSupport {
    @Autowired JdbcTemplate jdbc;
    @Autowired InitialAdminService admin;
    private final AccountPasswords passwords = new AccountPasswords();

    @Test void fourRolesAreAvailable() {
        assertEquals(List.of("ADMIN","OPERATOR","SUPERVISOR","VIEWER"),
                jdbc.queryForList("SELECT code FROM perfis_acesso ORDER BY code", String.class));
    }

    @Test @Transactional
    void bootstrapNeverDuplicatesOrChangesAnExistingAccount() {
        long originalCount = jdbc.queryForObject("SELECT count(*) FROM usuarios", Long.class);
        String username = "test-"+UUID.randomUUID();
        String password = "Credencial temporária de teste!";
        var result = admin.createIfEmpty(" "+username.toUpperCase(java.util.Locale.ROOT)+" ", "Administrador teste", password);
        if (originalCount == 0) {
            assertEquals(InitialAdminService.Result.CREATED, result);
            String hash = jdbc.queryForObject("SELECT password_hash FROM usuarios WHERE username=?", String.class, username);
            assertTrue(passwords.matches(password, hash));
            assertEquals("ADMIN",jdbc.queryForObject("SELECT role_code FROM usuarios WHERE username=?",String.class,username));
            assertEquals(Boolean.TRUE,jdbc.queryForObject("SELECT active FROM usuarios WHERE username=?",Boolean.class,username));
            assertEquals(InitialAdminService.Result.ALREADY_INITIALIZED,admin.createIfEmpty(username,"Outro nome","Outra senha de teste"));
            assertEquals(hash,jdbc.queryForObject("SELECT password_hash FROM usuarios WHERE username=?",String.class,username));
        } else {
            assertEquals(InitialAdminService.Result.ALREADY_INITIALIZED, result);
        }
        assertEquals(Math.max(originalCount,1L),jdbc.queryForObject("SELECT count(*) FROM usuarios",Long.class));
    }

    @Test @Transactional
    void rejectsUnknownRole() {
        assertThrows(DataIntegrityViolationException.class, () -> insert("test-"+UUID.randomUUID(),"INVALID",passwords.hash("Senha teste válida!")));
    }

    @Test @Transactional
    void rejectsPlainTextPassword() {
        assertThrows(DataIntegrityViolationException.class, () -> insert("test-"+UUID.randomUUID(),"VIEWER","senha em texto puro"));
    }

    @Test @Transactional
    void rejectsDuplicateUsername() {
        String username="test-"+UUID.randomUUID();
        String hash=passwords.hash("Senha teste válida!");
        insert(username,"VIEWER",hash);
        assertThrows(DataIntegrityViolationException.class, () -> insert(username,"OPERATOR",hash));
    }

    @Test @Transactional
    void rejectsNoncanonicalUsername() {
        assertThrows(DataIntegrityViolationException.class, () -> insert("UPPER-"+UUID.randomUUID(),"VIEWER",passwords.hash("Senha teste válida!")));
    }

    private void insert(String username,String role,String hash) {
        jdbc.update("INSERT INTO usuarios(id,username,name,password_hash,role_code) VALUES (?,?,?,?,?)",
                UUID.randomUUID(),username,"Usuário de teste",hash,role);
    }
}
