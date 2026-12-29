package br.com.gestaoproducao;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.repository.IndustrialStore;
import br.com.gestaoproducao.service.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

class IndustrialServiceTest {
    static final ZoneId ZONE=ZoneId.of("America/Sao_Paulo");
    static class TestClock extends Clock {
        private Instant time=Instant.parse("2026-12-28T09:00:00Z");
        public ZoneId getZone(){return ZONE;}
        public Clock withZone(ZoneId zone){return Clock.fixed(time,zone);}
        public Instant instant(){return time;}
        void advance(long minutes){time=time.plusSeconds(minutes*60);}
    }
    TestClock clock;
    IndustrialService service;
    String machine,product,operator,sector;
    LocalDate date;
    @BeforeEach void setup(){
        clock=new TestClock();service=new IndustrialService(new IndustrialStore(),clock);date=LocalDate.now(clock);
        sector=service.saveSector(null,new SectorInput("Usinagem","",CatalogStatus.ACTIVE)).id();
        product=service.saveProduct(null,new ProductInput("P-01","Eixo","",CatalogStatus.ACTIVE)).id();
        operator=service.saveOperator(null,new OperatorInput("10","Operador",sector,CatalogStatus.ACTIVE)).id();
        machine=service.saveMachine(null,new MachineInput("Torno",sector,MachineStatus.OPERATING,60)).id();
    }
    Order planned(int target){return service.saveOrder(null,new OrderInput(product,machine,target,date.plusDays(1),Priority.NORMAL));}
    Order started(int target){return service.transition(planned(target).id(),new TransitionInput(Action.START,""));}
    EntryInput entry(String order,int good,int scrap){return new EntryInput(order,date,Shift.FIRST,operator,good,scrap,scrap==0?null:ScrapCategory.DIMENSIONAL,scrap==0?"":"Desvio");}
    void conflict(org.junit.jupiter.api.function.Executable r){assertEquals(409,assertThrows(BusinessException.class,r).status());}
    void invalid(org.junit.jupiter.api.function.Executable r){assertEquals(400,assertThrows(BusinessException.class,r).status());}
    @Test void catalogUniquenessAndReferences(){
        conflict(()->service.saveSector(null,new SectorInput("  usinágem  ","",CatalogStatus.ACTIVE)));
        conflict(()->service.saveProduct(null,new ProductInput("p-01","Outro","",CatalogStatus.ACTIVE)));
        invalid(()->service.saveMachine(null,new MachineInput("X","missing",MachineStatus.OPERATING,60)));
        conflict(()->service.deleteSector(sector));
        service.saveSector(sector,new SectorInput("Usinagem","",CatalogStatus.INACTIVE));
        conflict(()->service.saveMachine(null,new MachineInput("X",sector,MachineStatus.OPERATING,60)));
        assertNotNull(service.saveMachine(machine,new MachineInput("Torno novo",sector,MachineStatus.OPERATING,60)));
    }
    @Test void productionLifecycleAndHistory(){
        Order o=planned(10);assertEquals(OrderStatus.PLANNED,o.status());
        conflict(()->service.saveEntry(null,entry(o.id(),1,0)));
        service.transition(o.id(),new TransitionInput(Action.START,""));
        conflict(()->service.transition(o.id(),new TransitionInput(Action.FINISH,"")));
        service.saveEntry(null,entry(o.id(),10,2));
        assertEquals(10,service.orderTotals(o.id()).good());
        Order done=service.transition(o.id(),new TransitionInput(Action.FINISH,""));
        assertEquals(OrderStatus.COMPLETED,done.status());assertEquals(4,done.history().size());
        assertEquals(Availability.AVAILABLE,service.availability(machine));
        conflict(()->service.deleteOrder(o.id()));conflict(()->service.deleteEntry(service.entries().getFirst().id()));
    }
    @Test void machineReservationAndMaintenance(){
        Order o=started(100),other=planned(100);
        conflict(()->service.transition(other.id(),new TransitionInput(Action.START,"")));
        conflict(()->service.saveMachine(machine,new MachineInput("Torno",sector,MachineStatus.STOPPED,60)));
        conflict(()->service.saveMaintenance(null,new MaintenanceInput(machine,MaintenanceType.CORRECTIVE,date,"Equipe","Reparo",MaintenanceStatus.IN_PROGRESS)));
        invalid(()->service.transition(o.id(),new TransitionInput(Action.PAUSE," ")));
        service.transition(o.id(),new TransitionInput(Action.PAUSE,"Setup"));
        Maintenance m=service.saveMaintenance(null,new MaintenanceInput(machine,MaintenanceType.CORRECTIVE,date,"Equipe","Reparo",MaintenanceStatus.IN_PROGRESS));
        conflict(()->service.transition(o.id(),new TransitionInput(Action.RESUME,"")));
        conflict(()->service.deleteMaintenance(m.id()));
        service.saveMaintenance(m.id(),new MaintenanceInput(machine,MaintenanceType.CORRECTIVE,date,"Equipe","Reparo",MaintenanceStatus.COMPLETED));
        assertEquals(OrderStatus.IN_PROGRESS,service.transition(o.id(),new TransitionInput(Action.RESUME,"")).status());
    }
    @Test void quantityReasonAndDateValidation(){
        Order o=started(10);invalid(()->service.saveEntry(null,entry(o.id(),0,0)));
        invalid(()->service.saveEntry(null,new EntryInput(o.id(),date,Shift.FIRST,operator,1,1,null,"")));
        invalid(()->service.saveEntry(null,new EntryInput(o.id(),date.plusDays(1),Shift.FIRST,operator,1,0,null,"")));
        conflict(()->service.saveEntry(null,entry(o.id(),11,0)));
        Entry e=service.saveEntry(null,entry(o.id(),8,2));
        service.saveEntry(e.id(),entry(o.id(),10,2));
        assertEquals(10,service.orderTotals(o.id()).good());
        conflict(()->service.saveEntry(null,entry(o.id(),1,0)));
    }
    @Test void downtimePausesAndBlocksUntilManualResume(){
        Order o=started(100);Downtime d=service.startStop(new StopInput(machine,StopReason.MECHANICAL,StopKind.UNPLANNED,"Rolamento"));
        assertEquals(o.id(),d.orderId());assertEquals(OrderStatus.PAUSED,service.order(o.id()).status());
        conflict(()->service.startStop(new StopInput(machine,StopReason.SETUP,StopKind.PLANNED,"Troca")));
        conflict(()->service.transition(o.id(),new TransitionInput(Action.RESUME,"")));
        clock.advance(30);Downtime ended=service.endStop(d.id());assertEquals(1800,Duration.between(ended.startedAt(),ended.endedAt()).toSeconds());
        assertEquals(OrderStatus.PAUSED,service.order(o.id()).status());
        service.transition(o.id(),new TransitionInput(Action.RESUME,""));conflict(()->service.endStop(d.id()));
    }
    @Test void oeeCalculatedFromActualWindowAndDowntime(){
        Order o=started(500);clock.advance(60);
        Downtime d=service.startStop(new StopInput(machine,StopReason.ELECTRICAL,StopKind.UNPLANNED,"Sensor"));clock.advance(60);service.endStop(d.id());
        service.transition(o.id(),new TransitionInput(Action.RESUME,""));service.saveEntry(null,entry(o.id(),360,60));
        Instant start=date.atTime(6,0).atZone(ZONE).toInstant(),end=date.atTime(14,0).atZone(ZONE).toInstant();
        PeriodInput in=new PeriodInput(machine,date,Shift.FIRST,start,end,60.0,true);
        invalid(()->service.savePeriod(in));clock.advance(360);
        service.savePeriod(in);conflict(()->service.savePeriod(in));
        var r=new IndicatorService(service,clock).report(machine,date,date,Shift.FIRST);
        assertEquals(1,r.summary().valid());assertEquals(480,r.summary().plannedMinutes());assertEquals(60,r.summary().downtimeMinutes());
        assertEquals(75,r.summary().oee(),1e-9);assertEquals(87.5,r.summary().availability(),1e-9);assertEquals(100,r.summary().performance(),1e-9);
        assertEquals(60,r.summary().mttr(),1e-9);assertEquals(420,r.summary().mtbf(),1e-9);
    }
    @Test void inconsistentCapacityExcludesOee(){
        Order o=started(100);service.saveEntry(null,entry(o.id(),100,0));clock.advance(480);
        Instant start=date.atTime(6,0).atZone(ZONE).toInstant(),end=date.atTime(14,0).atZone(ZONE).toInstant();
        service.savePeriod(new PeriodInput(machine,date,Shift.FIRST,start,end,1.0,true));
        var r=new IndicatorService(service,clock).report(null,null,null,null);
        assertEquals(1,r.summary().excluded());assertNull(r.summary().oee());assertNotNull(r.periods().getFirst().issue());
    }
    @Test void concurrentOrderStartsOnlyOneSucceeds() throws Exception {
        Order a=planned(10),b=planned(10);
        try(ExecutorService pool=Executors.newFixedThreadPool(2)){
            List<Callable<Boolean>> jobs=List.of(()->tryStart(a),()->tryStart(b));
            long successes=0;for(Future<Boolean> f:pool.invokeAll(jobs))if(f.get())successes++;
            assertEquals(1,successes);
        }
    }
    private boolean tryStart(Order o){try{service.transition(o.id(),new TransitionInput(Action.START,""));return true;}catch(BusinessException e){return false;}}
}
