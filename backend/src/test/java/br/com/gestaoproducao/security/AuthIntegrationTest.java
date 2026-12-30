package br.com.gestaoproducao.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"app.seed=false","app.admin.bootstrap=false"})
@ActiveProfiles("postgres")
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="RUN_POSTGRES_TESTS", matches="true")
@Transactional
class AuthIntegrationTest extends JwtTestSupport {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper mapper;
    @Autowired JwtTokens tokens;
    private final AccountPasswords passwords=new AccountPasswords();
    private static final String TEST_PASSWORD="Senha exclusiva apenas para teste 123!";
    private record Fixture(UUID id,String username) {}

    private Fixture account(String role,boolean active) {
        UUID id=UUID.randomUUID(); String username="test-"+id;
        jdbc.update("INSERT INTO usuarios(id,username,name,password_hash,role_code,active) VALUES(?,?,?,?,?,?)",
            id,username,"Conta temporária de teste",passwords.hash(TEST_PASSWORD),role,active);
        return new Fixture(id,username);
    }
    private String body(String username,String password) throws Exception {
        return mapper.writeValueAsString(Map.of("username",username,"password",password));
    }
    private String login(Fixture user) throws Exception {
        var response=mvc.perform(post("/api/auth/login").contentType("application/json")
                .content(body(user.username(),TEST_PASSWORD)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.tokenType").value("Bearer"))
            .andExpect(jsonPath("$.user.id").value(user.id().toString()))
            .andExpect(jsonPath("$.user.password").doesNotExist())
            .andExpect(jsonPath("$.user.hash").doesNotExist())
            .andExpect(jsonPath("$.expiresAt").exists())
            .andExpect(header().string("Cache-Control","no-store"))
            .andReturn().getResponse();
        assertFalse(response.getContentAsString().contains(TEST_PASSWORD));
        return "Bearer "+mapper.readTree(response.getContentAsString()).get("accessToken").asText();
    }

    @Test void loginAndProtectedProfileAndSnapshot() throws Exception {
        var user=account("ADMIN",true);
        String bearer=login(user);
        mvc.perform(get("/api/auth/me").header("Authorization",bearer)).andExpect(status().isOk())
            .andExpect(jsonPath("$.username").value(user.username())).andExpect(jsonPath("$.role").value("ADMIN"))
            .andExpect(jsonPath("$.password_hash").doesNotExist());
        mvc.perform(get("/api/snapshot").header("Authorization",bearer)).andExpect(status().isOk());
        mvc.perform(get("/api/banco/esquema").header("Authorization",bearer)).andExpect(status().isOk());
    }

    @Test void deniesMissingInvalidAndDeletedUserTokens() throws Exception {
        mvc.perform(get("/api/saude")).andExpect(status().isOk());
        mvc.perform(get("/api/snapshot")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        mvc.perform(post("/api/setores").contentType("application/json").content("{}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/banco")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/snapshot").header("Authorization","Bearer invalid")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/snapshot").header("Authorization","Bearer "+tokens.issue(UUID.randomUUID()).accessToken()))
            .andExpect(status().isUnauthorized());
    }

    @Test void wrongUnknownAndInactiveCredentialsReturnSameError() throws Exception {
        var user=account("ADMIN",true);
        var inactive=account("ADMIN",false);
        String expected=null;
        for(var entry:Map.of(user.username(),"senha errada",inactive.username(),TEST_PASSWORD,"missing-"+UUID.randomUUID(),TEST_PASSWORD).entrySet()) {
            String response=mvc.perform(post("/api/auth/login").contentType("application/json")
                .content(body(entry.getKey(),entry.getValue()))).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.accessToken").doesNotExist()).andReturn().getResponse().getContentAsString();
            if(expected==null) expected=response; else assertEquals(expected,response);
        }
    }

    @Test void deactivationInvalidatesAlreadyIssuedToken() throws Exception {
        var user=account("ADMIN",true);
        String token=login(user);
        jdbc.update("UPDATE usuarios SET active=false WHERE id=?",user.id());
        mvc.perform(get("/api/auth/me").header("Authorization",token)).andExpect(status().isUnauthorized());
    }

    @Test void roleChangeIsEffectiveWithoutNewToken() throws Exception {
        var user=account("ADMIN",true); String token=login(user);
        jdbc.update("UPDATE usuarios SET role_code='VIEWER' WHERE id=?",user.id());
        mvc.perform(get("/api/auth/me").header("Authorization",token)).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("VIEWER"));
        mvc.perform(post("/api/setores").header("Authorization",token).contentType("application/json").content("{}"))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test void viewerCanReadButCannotWriteOrReadDatabaseDiagnostics() throws Exception {
        String token=login(account("VIEWER",true));
        mvc.perform(get("/api/snapshot").header("Authorization",token)).andExpect(status().isOk());
        mvc.perform(post("/api/apontamentos").header("Authorization",token).contentType("application/json").content("{}"))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/banco").header("Authorization",token)).andExpect(status().isForbidden());
    }

    @Test void operatorCanSubmitEntriesAndStopsButCannotChangeCatalogs() throws Exception {
        String token=login(account("OPERATOR",true));
        // Invalid business payload reaches validation only when the route is authorized.
        mvc.perform(post("/api/apontamentos").header("Authorization",token).contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/paradas").header("Authorization",token).contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/setores").header("Authorization",token).contentType("application/json").content("{}"))
            .andExpect(status().isForbidden());
        mvc.perform(delete("/api/apontamentos/nonexistent").header("Authorization",token)).andExpect(status().isForbidden());
    }

    @Test void supervisorAndAdminMayCreateIndustrialRecords() throws Exception {
        for(String role:new String[]{"SUPERVISOR","ADMIN"}) {
            String token=login(account(role,true));
            mvc.perform(post("/api/setores").header("Authorization",token).contentType("application/json")
                .content(mapper.writeValueAsString(Map.of("name","Setor teste "+UUID.randomUUID(),"description","","status","ACTIVE"))))
                .andExpect(status().isCreated());
        }
    }
}
