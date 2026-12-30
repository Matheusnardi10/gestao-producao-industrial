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

    @Test void onlyAdminCanManageUsersAndNoCredentialsAreReturned() throws Exception {
        mvc.perform(get("/api/usuarios")).andExpect(status().isUnauthorized());
        for(String role:new String[]{"SUPERVISOR","OPERATOR","VIEWER"}){
            String bearer="Bearer "+tokens.issue(account(role,true).id()).accessToken();
            mvc.perform(get("/api/usuarios").header("Authorization",bearer)).andExpect(status().isForbidden());
            mvc.perform(post("/api/usuarios").header("Authorization",bearer).contentType("application/json").content("{}")).andExpect(status().isForbidden());
            mvc.perform(put("/api/usuarios/"+UUID.randomUUID()+"/senha").header("Authorization",bearer).contentType("application/json").content("{}")).andExpect(status().isForbidden());
        }
        String bearer="Bearer "+tokens.issue(account("ADMIN",true).id()).accessToken();
        var response=mvc.perform(get("/api/usuarios").header("Authorization",bearer)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertFalse(response.contains("password"));assertFalse(response.contains("authVersion"));
    }

    @Test void createUpdateResetAndDeactivateRevokePreviousTokens() throws Exception {
        var admin=account("ADMIN",true);
        String bearer="Bearer "+tokens.issue(admin.id()).accessToken();
        String username="test-"+UUID.randomUUID();
        String data=mapper.writeValueAsString(Map.of("username",username.toUpperCase(),"name","Novo usuário","role","VIEWER","password",TEST_PASSWORD));
        var created=mvc.perform(post("/api/usuarios").header("Authorization",bearer).contentType("application/json").content(data))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.username").value(username)).andExpect(jsonPath("$.active").value(true))
            .andExpect(jsonPath("$.password").doesNotExist()).andReturn().getResponse();
        UUID id=UUID.fromString(mapper.readTree(created.getContentAsString()).get("id").asText());
        assertFalse(created.getContentAsString().contains(TEST_PASSWORD));
        mvc.perform(post("/api/usuarios").header("Authorization",bearer).contentType("application/json").content(data)).andExpect(status().isConflict());
        String token=login(new Fixture(id,username));
        String newPassword="Outra senha temporária 123!";
        mvc.perform(put("/api/usuarios/"+id+"/senha").header("Authorization",bearer).contentType("application/json")
            .content(mapper.writeValueAsString(Map.of("password",newPassword)))).andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/me").header("Authorization",token)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType("application/json").content(body(username,TEST_PASSWORD))).andExpect(status().isUnauthorized());
        var logged=mvc.perform(post("/api/auth/login").contentType("application/json").content(body(username,newPassword))).andExpect(status().isOk()).andReturn().getResponse();
        String fresh="Bearer "+mapper.readTree(logged.getContentAsString()).get("accessToken").asText();
        String change=mapper.writeValueAsString(Map.of("name","Nome revisado","role","OPERATOR","active",true));
        mvc.perform(put("/api/usuarios/"+id).header("Authorization",bearer).contentType("application/json").content(change)).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("OPERATOR"));
        mvc.perform(get("/api/auth/me").header("Authorization",fresh)).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("OPERATOR"));
        for(boolean active:new boolean[]{false,true}){
            mvc.perform(put("/api/usuarios/"+id).header("Authorization",bearer).contentType("application/json")
                .content(mapper.writeValueAsString(Map.of("name","Nome revisado","role","OPERATOR","active",active)))).andExpect(status().isOk());
            mvc.perform(get("/api/auth/me").header("Authorization",fresh)).andExpect(status().isUnauthorized());
        }
    }

    @Test void protectsOwnAdminAndValidatesInput() throws Exception {
        var admin=account("ADMIN",true);String bearer="Bearer "+tokens.issue(admin.id()).accessToken();
        for(var body:java.util.List.of(Map.of("name","Admin","role","VIEWER","active",true),Map.of("name","Admin","role","ADMIN","active",false))){
            mvc.perform(put("/api/usuarios/"+admin.id()).header("Authorization",bearer).contentType("application/json").content(mapper.writeValueAsString(body))).andExpect(status().isConflict());
        }
        mvc.perform(post("/api/usuarios").header("Authorization",bearer).contentType("application/json")
            .content(mapper.writeValueAsString(Map.of("username","bad user","name","Teste","role","VIEWER","password","curta")))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/usuarios/"+admin.id()+"/senha").header("Authorization",bearer).contentType("application/json").content("{\"password\":\"curta\"}")).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/usuarios/"+admin.id()).header("Authorization",bearer)).andExpect(status().isMethodNotAllowed());
        mvc.perform(get("/api/auth/me").header("Authorization",bearer)).andExpect(status().isOk());
    }

    @Test void auditRecordsActorAndCommittedOperationWithoutSecrets() throws Exception {
        var user=account("ADMIN",true);
        String bearer=login(user);
        String payload=mapper.writeValueAsString(Map.of("name","Audit "+UUID.randomUUID(),"description","internal description","status","ACTIVE"));
        var created=mvc.perform(post("/api/setores").header("Authorization",bearer).contentType("application/json").content(payload))
            .andExpect(status().isCreated()).andReturn().getResponse();
        String id=mapper.readTree(created.getContentAsString()).get("id").asText();
        mvc.perform(put("/api/setores/"+id).header("Authorization",bearer).contentType("application/json").content(payload)).andExpect(status().isOk());
        mvc.perform(delete("/api/setores/"+id).header("Authorization",bearer)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/setores/"+id).header("Authorization",bearer)).andExpect(status().isNotFound());
        String result=mvc.perform(get("/api/auditoria").header("Authorization",bearer).param("username",user.username()).param("resource","SECTOR"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(3))
            .andExpect(jsonPath("$.items[0].action").value("DELETE"))
            .andExpect(jsonPath("$.items[0].resourceId").value(id))
            .andExpect(jsonPath("$.items[0].actorUsername").value(user.username()))
            .andReturn().getResponse().getContentAsString();
        assertFalse(result.contains("internal description"));assertFalse(result.contains(TEST_PASSWORD));
        mvc.perform(get("/api/auditoria").header("Authorization",bearer).param("username",user.username()).param("size","1").param("page","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(4)).andExpect(jsonPath("$.items.length()").value(1));
    }

    @Test void auditIsReadOnlyAdminAndLoginThrottleReturns429() throws Exception {
        var admin=account("ADMIN",true);String bearer="Bearer "+tokens.issue(admin.id()).accessToken();
        mvc.perform(get("/api/auditoria")).andExpect(status().isUnauthorized());
        for(String role:new String[]{"SUPERVISOR","OPERATOR","VIEWER"}){
            String other="Bearer "+tokens.issue(account(role,true).id()).accessToken();
            mvc.perform(get("/api/auditoria").header("Authorization",other)).andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/auditoria").header("Authorization",bearer).contentType("application/json").content("{}")).andExpect(status().isForbidden());
        mvc.perform(get("/api/auditoria").header("Authorization",bearer).param("size","101")).andExpect(status().isBadRequest());
        String missing="missing-"+UUID.randomUUID();
        for(int i=0;i<5;i++)
            mvc.perform(post("/api/auth/login").with(r->{r.setRemoteAddr("192.0.2.95");return r;}).contentType("application/json")
                .content(body(missing,"invalid password"))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").with(r->{r.setRemoteAddr("192.0.2.95");return r;}).header("X-Forwarded-For","198.51.100.1")
            .contentType("application/json").content(body(missing,"invalid password")))
            .andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"))
            .andExpect(jsonPath("$.code").value("TOO_MANY_ATTEMPTS"));
        var failures=jdbc.queryForObject("SELECT count(*) FROM auditoria WHERE action='LOGIN_FAILURE' AND actor_username IS NULL AND detail IS NULL",Long.class);
        assertTrue(failures>=5);
    }

    @Test void userAdministrationAuditsOnlyMetadata() throws Exception {
        var admin=account("ADMIN",true);String bearer="Bearer "+tokens.issue(admin.id()).accessToken();
        String login="test-"+UUID.randomUUID();
        var created=mvc.perform(post("/api/usuarios").header("Authorization",bearer).contentType("application/json")
            .content(mapper.writeValueAsString(Map.of("username",login,"name","User audit","role","VIEWER","password",TEST_PASSWORD))))
            .andExpect(status().isCreated()).andReturn().getResponse();
        String id=mapper.readTree(created.getContentAsString()).get("id").asText();
        mvc.perform(put("/api/usuarios/"+id).header("Authorization",bearer).contentType("application/json")
            .content(mapper.writeValueAsString(Map.of("name","Edited","role","OPERATOR","active",false)))).andExpect(status().isOk());
        mvc.perform(put("/api/usuarios/"+id+"/senha").header("Authorization",bearer).contentType("application/json")
            .content(mapper.writeValueAsString(Map.of("password",TEST_PASSWORD)))).andExpect(status().isNoContent());
        String result=mvc.perform(get("/api/auditoria").header("Authorization",bearer).param("resource","USER").param("username",admin.username()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(3)).andExpect(jsonPath("$.items[0].action").value("RESET_PASSWORD"))
            .andReturn().getResponse().getContentAsString();
        assertFalse(result.contains(TEST_PASSWORD));assertFalse(result.contains("password_hash"));assertFalse(result.contains("Edited"));
    }
}
