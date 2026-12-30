package br.com.gestaoproducao;

import org.junit.jupiter.api.Test;
import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.persistence.entity.*;
import jakarta.persistence.EntityManager;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.service.IndustrialService;
import br.com.gestaoproducao.service.BusinessException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.Clock;
import java.time.LocalTime;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Opt-in integration check against an actual PostgreSQL instance. */
@EnabledIfEnvironmentVariable(named="RUN_POSTGRES_TESTS", matches="true")
@SpringBootTest(properties={"app.seed=false","app.admin.bootstrap=false"})
@ActiveProfiles("postgres")
@AutoConfigureMockMvc
class PostgresConnectionTest extends br.com.gestaoproducao.security.JwtTestSupport {
    @Autowired MockMvc mvc;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate jdbc;
    @Autowired IndustrialService service;
    @Autowired Clock clock;
    @Autowired PlatformTransactionManager manager;

    @Test @Transactional
    void industrialServicesPersistAndPreserveHistory() {
        String suffix=UUID.randomUUID().toString();
        LocalDate today=LocalDate.now(clock);
        Sector sector=service.saveSector(null,new SectorInput("Setor "+suffix,"Inicial",CatalogStatus.ACTIVE));
        Product product=service.saveProduct(null,new ProductInput("P-"+suffix,"Produto","",CatalogStatus.ACTIVE));
        Operator operator=service.saveOperator(null,new OperatorInput("R-"+suffix,"Operador",sector.id(),CatalogStatus.ACTIVE));
        Machine machine=service.saveMachine(null,new MachineInput("Máquina",sector.id(),MachineStatus.OPERATING,120));
        service.saveSector(sector.id(),new SectorInput(sector.name(),"Atualizado",CatalogStatus.ACTIVE));
        service.saveMachine(machine.id(),new MachineInput(machine.name(),sector.id(),MachineStatus.OPERATING,130));
        Order order=service.saveOrder(null,new OrderInput(product.id(),machine.id(),100,today.plusDays(1),Priority.NORMAL));
        long firstEventId=jdbc.queryForObject("SELECT id FROM ordem_eventos WHERE order_id=?",Long.class,order.id());
        service.transition(order.id(),new TransitionInput(Action.START,""));
        int hour=LocalTime.now(clock).getHour();
        Shift shift=hour<6||hour>=22?Shift.THIRD:hour<14?Shift.FIRST:Shift.SECOND;
        LocalDate entryDate=hour<6?today.minusDays(1):today;
        Entry entry=service.saveEntry(null,new EntryInput(order.id(),entryDate,shift,operator.id(),10,1,ScrapCategory.OTHER,"Teste"));
        service.saveEntry(entry.id(),new EntryInput(order.id(),entryDate,shift,operator.id(),20,0,null,""));
        Downtime stop=service.startStop(new StopInput(machine.id(),StopReason.MECHANICAL,StopKind.UNPLANNED,"Teste"));
        assertEquals(OrderStatus.PAUSED,service.order(order.id()).status());
        service.endStop(stop.id());
        service.transition(order.id(),new TransitionInput(Action.RESUME,""));
        Maintenance maintenance=service.saveMaintenance(null,new MaintenanceInput(machine.id(),MaintenanceType.PREVENTIVE,today,"Equipe","Inspeção",MaintenanceStatus.SCHEDULED));
        LocalDate yesterday=today.minusDays(1);
        var start=yesterday.atTime(6,0).atZone(clock.getZone()).toInstant();
        Period period=service.savePeriod(new PeriodInput(machine.id(),yesterday,Shift.FIRST,start,start.plusSeconds(28800),120.0,true));
        em.flush(); em.clear();
        assertEquals("postgres",service.storage());
        assertEquals("Atualizado",service.sector(sector.id()).description());
        assertEquals(130,service.machine(machine.id()).capacity());
        assertEquals(20,service.orderTotals(order.id()).good());
        assertEquals(20,service.entry(entry.id()).good());
        assertNotNull(service.downtime(stop.id()).endedAt());
        assertEquals(MaintenanceStatus.SCHEDULED,service.maintenance(maintenance.id()).status());
        assertEquals(period.id(),service.period(period.id()).id());
        assertEquals(List.of("CREATED","START","ENTRY_CREATED","ENTRY_UPDATED","STOP_STARTED","STOP_ENDED","RESUME"),
            service.order(order.id()).history().stream().map(Event::type).toList());
        assertEquals(firstEventId,jdbc.queryForObject("SELECT id FROM ordem_eventos WHERE order_id=? AND sequence_no=0",Long.class,order.id()));
        service.deleteEntry(entry.id());
        service.deleteMaintenance(maintenance.id());
        service.deletePeriod(period.id());
        Order planned=service.saveOrder(null,new OrderInput(product.id(),machine.id(),10,today.plusDays(1),Priority.NORMAL));
        service.deleteOrder(planned.id());
        assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM ordem_eventos WHERE order_id=?",Integer.class,planned.id()));
        assertEquals(0,service.orderTotals(order.id()).good());
    }

    @Test void rollbackLeavesNoPartialRegistration() {
        String name="Rollback "+UUID.randomUUID();
        var tx=new TransactionTemplate(manager);
        assertThrows(IllegalStateException.class,()->tx.execute(status->{
            service.saveSector(null,new SectorInput(name,"",CatalogStatus.ACTIVE));
            throw new IllegalStateException("simulated failure");
        }));
        assertFalse(service.sectors().stream().anyMatch(sector->sector.name().equals(name)));
    }

    @Test void healthUsesPostgres() throws Exception {
        mvc.perform(get("/api/saude")).andExpect(status().isOk()).andExpect(jsonPath("$.storage").value("postgres"));
    }

    @Test @org.springframework.security.test.context.support.WithMockUser(roles="ADMIN")
    void confirmsSchemaMigration() throws Exception {
        mvc.perform(get("/api/banco/esquema"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.migration").value("4"))
            .andExpect(jsonPath("$.tableCount").value(13))
            .andExpect(jsonPath("$.missing").isEmpty())
            .andExpect(jsonPath("$.storage").value("postgres"));
    }

    @Test @Transactional
    void roundTripsAllEntitiesWithRelationships() {
        String suffix = UUID.randomUUID().toString();
        LocalDate date = LocalDate.of(2026,12,29);
        Instant start = Instant.parse("2026-12-29T09:00:00Z");
        Sector sector = new Sector("ST-"+suffix,"Setor "+suffix,"",CatalogStatus.ACTIVE);
        Product product = new Product("PR-"+suffix,"P-"+suffix,"Produto","",CatalogStatus.ACTIVE);
        Operator operator = new Operator("OPR-"+suffix,"R-"+suffix,"Operador",sector.id(),CatalogStatus.ACTIVE);
        Machine machine = new Machine("M-"+suffix,"Máquina",sector.id(),MachineStatus.OPERATING,120);
        Order order = new Order("OP-"+suffix,product.id(),machine.id(),500,date,Priority.HIGH,OrderStatus.PAUSED,
            List.of(new Event("CREATED",start,"Cadastro",OrderStatus.PLANNED),
                new Event("START",start.plusSeconds(1),"",OrderStatus.IN_PROGRESS),
                new Event("PAUSE",start.plusSeconds(2),"Parada",OrderStatus.PAUSED)));
        Entry entry = new Entry("AP-"+suffix,order.id(),date,Shift.FIRST,operator.id(),30,2,ScrapCategory.DIMENSIONAL,"Teste");
        Maintenance maintenance = new Maintenance("MT-"+suffix,machine.id(),MaintenanceType.PREVENTIVE,date,"Equipe","Revisão",MaintenanceStatus.SCHEDULED);
        Downtime stop = new Downtime("PD-"+suffix,machine.id(),order.id(),StopReason.MECHANICAL,StopKind.UNPLANNED,"Teste",start.plusSeconds(2),null);
        Period period = new Period("PE-"+suffix,machine.id(),date,Shift.FIRST,start,start.plusSeconds(28800),120.5,start.plusSeconds(28800));
        var se = new SectorEntity(sector); em.persist(se);
        var pr = new ProductEntity(product); em.persist(pr);
        var op = new OperatorEntity(operator,se); em.persist(op);
        var ma = new MachineEntity(machine,se); em.persist(ma);
        var or = new OrderEntity(order,pr,ma); em.persist(or);
        em.persist(new EntryEntity(entry,or,op));
        em.persist(new MaintenanceEntity(maintenance,ma));
        em.persist(new DowntimeEntity(stop,ma,or));
        em.persist(new PeriodEntity(period,ma));
        em.flush(); em.clear();
        assertEquals(sector,em.find(SectorEntity.class,sector.id()).toDomain());
        assertEquals(product,em.find(ProductEntity.class,product.id()).toDomain());
        assertEquals(operator,em.find(OperatorEntity.class,operator.id()).toDomain());
        assertEquals(machine,em.find(MachineEntity.class,machine.id()).toDomain());
        assertEquals(order,em.find(OrderEntity.class,order.id()).toDomain());
        assertEquals(entry,em.find(EntryEntity.class,entry.id()).toDomain());
        assertEquals(maintenance,em.find(MaintenanceEntity.class,maintenance.id()).toDomain());
        assertEquals(stop,em.find(DowntimeEntity.class,stop.id()).toDomain());
        assertEquals(period,em.find(PeriodEntity.class,period.id()).toDomain());
    }

    @Test @Transactional
    void rejectsOrphanMachine() {
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
            "INSERT INTO maquinas(id,name,sector_id,status,capacity) VALUES (?,?,?,?,?)",
            "M-"+UUID.randomUUID(),"Teste", "ST-"+UUID.randomUUID(),"OPERATING",120));
    }

    @Test @Transactional
    void rejectsDuplicateProductCodeIgnoringCaseAndSpaces() {
        String suffix = UUID.randomUUID().toString();
        String sql = "INSERT INTO produtos(id,code,name,description,status) VALUES (?,?,?,?,?)";
        jdbc.update(sql,"PR-"+UUID.randomUUID(),"P-"+suffix,"Teste","","ACTIVE");
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(sql,
            "PR-"+UUID.randomUUID()," p-"+suffix.toUpperCase(Locale.ROOT)+" ","Outro","","ACTIVE"));
    }

    @Test @Transactional
    void rejectsNonpositiveCapacity() {
        String sector = "ST-"+UUID.randomUUID();
        jdbc.update("INSERT INTO setores(id,name,description,status) VALUES (?,?,?,?)",sector,sector,"","ACTIVE");
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
            "INSERT INTO maquinas(id,name,sector_id,status,capacity) VALUES (?,?,?,?,?)",
            "M-"+UUID.randomUUID(),"Teste",sector,"OPERATING",0));
    }

    @Test @org.springframework.security.test.context.support.WithMockUser(roles="ADMIN")
    void confirmsActualDatabaseConnection() throws Exception {
        mvc.perform(get("/api/banco"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").isNotEmpty())
                .andExpect(jsonPath("$.user").isNotEmpty())
                .andExpect(jsonPath("$.serverVersion").isNotEmpty())
                .andExpect(jsonPath("$.storage").value("postgres"));
    }
}
