package br.com.gestaoproducao;

import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.ActiveProfiles;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.*;

@SpringBootTest(properties="app.seed=false")
@ActiveProfiles("memory")
@AutoConfigureMockMvc
class ApiIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    private String json(Object o)throws Exception{return mapper.writeValueAsString(o);}
    private String create(String path,Object o)throws Exception{
        var res=mvc.perform(post("/api/"+path).contentType(MediaType.APPLICATION_JSON).content(json(o))).andExpect(status().isCreated()).andReturn();
        return mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }
    @Test void healthAndEmptyReport()throws Exception{
        mvc.perform(get("/api/saude")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP")).andExpect(jsonPath("$.storage").value("memory"));
        mvc.perform(get("/api/indicadores").param("from","2030-01-01").param("to","2030-01-02")).andExpect(status().isOk()).andExpect(jsonPath("$.summary.valid").value(0));
    }
    @Test void validationNotFoundAndUnknownFields()throws Exception{
        mvc.perform(post("/api/setores").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"\",\"status\":\"ACTIVE\"}")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR")).andExpect(jsonPath("$.fields.name").exists());
        mvc.perform(post("/api/setores").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"X\",\"status\":\"INVALID\"}")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_FORMAT"));
        mvc.perform(post("/api/setores").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"X\",\"status\":\"ACTIVE\",\"id\":\"injetado\"}")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/maquinas/inexistente")).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
    @Test void apiCatalogAndProductionFlow()throws Exception{
        String sector=create("setores",Map.of("name","Setor HTTP","description","","status","ACTIVE"));
        String product=create("produtos",Map.of("code","HTTP-1","name","Peça","status","ACTIVE"));
        String machine=create("maquinas",Map.of("name","Torno HTTP","sectorId",sector,"status","OPERATING","capacity",120));
        String order=create("ordens",Map.of("productId",product,"machineId",machine,"target",10,"due","2030-01-01","priority","NORMAL"));
        mvc.perform(post("/api/ordens/{id}/transicoes",order).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"START\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        String stop=create("paradas",Map.of("machineId",machine,"reason","MECHANICAL","kind","UNPLANNED","description","Falha"));
        mvc.perform(get("/api/ordens/{id}",order)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAUSED"));
        mvc.perform(post("/api/ordens/{id}/transicoes",order).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"RESUME\"}")).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("BUSINESS_CONFLICT"));
        mvc.perform(post("/api/paradas/{id}/encerrar",stop)).andExpect(status().isOk()).andExpect(jsonPath("$.endedAt").isNotEmpty());
        mvc.perform(post("/api/ordens/{id}/transicoes",order).contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"RESUME\"}")).andExpect(status().isOk());
        mvc.perform(delete("/api/setores/{id}",sector)).andExpect(status().isConflict());
        mvc.perform(get("/api/snapshot")).andExpect(status().isOk()).andExpect(jsonPath("$.machines[*].id",hasItem(machine)));
    }
}
