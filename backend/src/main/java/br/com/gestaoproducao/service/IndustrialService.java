package br.com.gestaoproducao.service;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.domain.Domain.Period;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.repository.*;
import java.time.*;
import java.text.Normalizer;
import java.util.*;
import java.util.function.Predicate;
import java.util.function.Consumer;
import static br.com.gestaoproducao.service.BusinessException.*;

/** Rules shared by the memory and transactional PostgreSQL profiles. */
public class IndustrialService {
    private final IndustrialStore store;
    private final Clock clock;
    public IndustrialService(IndustrialStore store,Clock clock){this.store=store;this.clock=clock;}
    public String storage(){return store.storage();}
    /** The whole seed is one transaction in PostgreSQL, and only an entirely empty store is eligible. */
    public synchronized void seedIfEmpty(Consumer<IndustrialService> seed) {
        Snapshot state=snapshot();
        if(!state.sectors().isEmpty() || !state.products().isEmpty() || !state.operators().isEmpty()
            || !state.machines().isEmpty() || !state.orders().isEmpty() || !state.entries().isEmpty()
            || !state.maintenance().isEmpty() || !state.downtimes().isEmpty() || !state.periods().isEmpty())return;
        seed.accept(this);
    }
    private String id(String prefix){return prefix+"-"+UUID.randomUUID();}
    private static String text(String s){return s==null?"":s.trim();}
    private static String normalized(String s){return Normalizer.normalize(text(s),Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT);}
    private static <T extends Identified> T get(RecordRepository<T> repo,String id){return repo.findById(id).orElseThrow(()->notFound("Registro não encontrado: "+id));}
    private static <T extends Identified> T linked(RecordRepository<T> repo,String id){return repo.findById(id).orElseThrow(()->invalid("Vínculo inexistente: "+id));}
    private static void check(boolean condition,String message){if(condition)throw conflict(message);}
    private static void require(boolean condition,String message){if(!condition)throw invalid(message);}
    private static <T extends Identified> boolean any(RecordRepository<T> repo,Predicate<T> test){return repo.findAll().stream().anyMatch(test);}
    private static void active(CatalogStatus status,String current,String previous){check(status==CatalogStatus.INACTIVE&&!Objects.equals(current,previous),"Cadastro vinculado está inativo.");}
    private static boolean terminal(Order o){return o.status()==OrderStatus.COMPLETED||o.status()==OrderStatus.CANCELLED;}
    private List<Order> activeOrders(String machine){return store.orders.findAll().stream().filter(o->o.machineId().equals(machine)&&o.status()==OrderStatus.IN_PROGRESS).toList();}
    private Availability availability(String machineId,String ignoreOrder){
        Machine m=get(store.machines,machineId);
        if(m.status()!=MachineStatus.OPERATING||any(store.maintenance,x->x.machineId().equals(machineId)&&x.status()==MaintenanceStatus.IN_PROGRESS)||any(store.downtimes,x->x.machineId().equals(machineId)&&x.endedAt()==null))return Availability.UNAVAILABLE;
        return activeOrders(machineId).stream().anyMatch(o->!o.id().equals(ignoreOrder))?Availability.IN_USE:Availability.AVAILABLE;
    }
    public synchronized Availability availability(String id){return availability(id,null);}
    public synchronized List<Sector> sectors(){return store.sectors.findAll();}
    public synchronized List<Product> products(){return store.products.findAll();}
    public synchronized List<Operator> operators(){return store.operators.findAll();}
    public synchronized List<Machine> machines(){return store.machines.findAll();}
    public synchronized List<Order> orders(){return store.orders.findAll();}
    public synchronized List<Entry> entries(){return store.entries.findAll();}
    public synchronized List<Maintenance> maintenance(){return store.maintenance.findAll();}
    public synchronized List<Downtime> downtimes(){return store.downtimes.findAll();}
    public synchronized List<Period> periods(){return store.periods.findAll();}
    public synchronized Sector sector(String id){return get(store.sectors,id);}
    public synchronized Product product(String id){return get(store.products,id);}
    public synchronized Operator operator(String id){return get(store.operators,id);}
    public synchronized Machine machine(String id){return get(store.machines,id);}
    public synchronized Order order(String id){return get(store.orders,id);}
    public synchronized Entry entry(String id){return get(store.entries,id);}
    public synchronized Maintenance maintenance(String id){return get(store.maintenance,id);}
    public synchronized Downtime downtime(String id){return get(store.downtimes,id);}
    public synchronized Period period(String id){return get(store.periods,id);}
    public synchronized Sector saveSector(String id,SectorInput input){
        if(id!=null)get(store.sectors,id);
        check(any(store.sectors,s->!s.id().equals(id)&&normalized(s.name()).equals(normalized(input.name()))),"Já existe setor com este nome.");
        return store.sectors.save(new Sector(id==null?id("ST"):id,text(input.name()),text(input.description()),input.status()));
    }
    public synchronized Product saveProduct(String id,ProductInput input){
        if(id!=null)get(store.products,id);
        check(any(store.products,p->!p.id().equals(id)&&normalized(p.code()).equals(normalized(input.code()))),"Código de produto já cadastrado.");
        return store.products.save(new Product(id==null?id("PR"):id,text(input.code()),text(input.name()),text(input.description()),input.status()));
    }
    public synchronized Operator saveOperator(String id,OperatorInput input){
        Operator previous=id==null?null:get(store.operators,id);
        check(any(store.operators,o->!o.id().equals(id)&&normalized(o.registration()).equals(normalized(input.registration()))),"Matrícula já cadastrada.");
        String sectorId=text(input.sectorId());
        if(!sectorId.isEmpty())active(linked(store.sectors,sectorId).status(),sectorId,previous==null?null:previous.sectorId());
        return store.operators.save(new Operator(id==null?id("OPR"):id,text(input.registration()),text(input.name()),sectorId.isEmpty()?null:sectorId,input.status()));
    }
    public synchronized Machine saveMachine(String id,MachineInput input){
        Machine previous=id==null?null:get(store.machines,id);
        active(linked(store.sectors,input.sectorId()).status(),input.sectorId(),previous==null?null:previous.sectorId());
        check(id!=null&&input.status()!=MachineStatus.OPERATING&&!activeOrders(id).isEmpty(),"Pause a ordem antes de indisponibilizar a máquina.");
        return store.machines.save(new Machine(id==null?id("M"):id,text(input.name()),input.sectorId(),input.status(),input.capacity()));
    }
    private Order event(Order o,OrderStatus status,String type,String detail){
        ArrayList<Event> events=new ArrayList<>(o.history());events.add(new Event(type,clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS),detail,status));
        return new Order(o.id(),o.productId(),o.machineId(),o.target(),o.due(),o.priority(),status,events);
    }
    public synchronized ProductionTotals orderTotals(String id){get(store.orders,id);return totals(store.entries.findAll().stream().filter(e->e.orderId().equals(id)).toList());}
    private static ProductionTotals totals(List<Entry> entries){
        long good=entries.stream().mapToLong(Entry::good).sum(),scrap=entries.stream().mapToLong(Entry::scrap).sum(),all=good+scrap;
        return new ProductionTotals(good,scrap,all,all==0?null:good*100.0/all);
    }
    public synchronized Order saveOrder(String id,OrderInput input){
        Order old=id==null?null:get(store.orders,id);
        linked(store.machines,input.machineId());
        active(linked(store.products,input.productId()).status(),input.productId(),old==null?null:old.productId());
        if(old!=null){
            check(terminal(old),"Ordem encerrada não pode ser alterada.");
            check(old.status()!=OrderStatus.PLANNED&&(!old.productId().equals(input.productId())||!old.machineId().equals(input.machineId())),"Produto e máquina são fixos após o início.");
            check(orderTotals(id).good()>input.target(),"Meta inferior ao total aprovado.");
        }
        Order o=new Order(id==null?id("OP"):id,input.productId(),input.machineId(),input.target(),input.due(),input.priority(),old==null?OrderStatus.PLANNED:old.status(),old==null?List.of():old.history());
        return store.orders.save(event(o,o.status(),old==null?"CREATED":"UPDATED",old==null?"Ordem cadastrada.":"Parâmetros da ordem atualizados."));
    }
    public synchronized Order transition(String id,TransitionInput input){
        Order o=get(store.orders,id);Action a=input.action();String reason=text(input.reason());
        check(terminal(o),"Ordem já encerrada.");
        OrderStatus next=switch(a){
            case START -> {check(o.status()!=OrderStatus.PLANNED,"Somente ordens planejadas podem iniciar.");yield OrderStatus.IN_PROGRESS;}
            case PAUSE -> {check(o.status()!=OrderStatus.IN_PROGRESS,"Somente ordens em produção podem pausar.");require(!reason.isBlank(),"Informe o motivo da pausa.");yield OrderStatus.PAUSED;}
            case RESUME -> {check(o.status()!=OrderStatus.PAUSED,"Somente ordens pausadas podem retomar.");yield OrderStatus.IN_PROGRESS;}
            case FINISH -> {check(o.status()!=OrderStatus.IN_PROGRESS&&o.status()!=OrderStatus.PAUSED,"Ordem ainda não iniciada.");check(orderTotals(id).good()<o.target(),"Meta de peças aprovadas ainda não atingida.");yield OrderStatus.COMPLETED;}
            case CANCEL -> {require(!reason.isBlank(),"Informe o motivo do cancelamento.");yield OrderStatus.CANCELLED;}
        };
        if(a==Action.START||a==Action.RESUME)check(availability(o.machineId(),o.id())!=Availability.AVAILABLE,"Máquina indisponível ou ocupada.");
        return store.orders.save(event(o,next,a.name(),reason));
    }
    public synchronized Entry saveEntry(String id,EntryInput input){
        Entry old=id==null?null:get(store.entries,id);
        Order o=linked(store.orders,input.orderId());
        check(old!=null&&!old.orderId().equals(o.id()),"Não é possível trocar a ordem do apontamento.");
        check(o.status()!=OrderStatus.IN_PROGRESS,"Apontamento exige ordem em produção.");
        check(availability(o.machineId(),o.id())!=Availability.AVAILABLE,"Máquina indisponível ou ocupada.");
        active(linked(store.operators,input.operatorId()).status(),input.operatorId(),old==null?null:old.operatorId());
        require((long)input.good()+input.scrap()>0,"Informe pelo menos uma peça.");
        require(!input.date().isAfter(LocalDate.now(clock)),"Data de apontamento futura.");
        Optional<Instant> started=o.history().stream().filter(e->e.type().equals(Action.START.name())).map(Event::timestamp).findFirst();
        // Third shift is dated by its start day, which can be the previous calendar day after midnight.
        require(started.isEmpty()||!input.date().isBefore(started.get().atZone(clock.getZone()).toLocalDate().minusDays(input.shift()==Shift.THIRD&&started.get().atZone(clock.getZone()).toLocalTime().isBefore(LocalTime.of(6,0))?1:0)),"Data anterior ao início da ordem.");
        require(input.scrap()==0||(input.scrapCategory()!=null&&!text(input.reason()).isEmpty()),"Refugo exige classificação e motivo.");
        long after=orderTotals(o.id()).good()-(old==null?0:old.good())+input.good();
        check(after>o.target(),"Quantidade aprovada ultrapassa a meta.");
        Entry e=new Entry(id==null?id("AP"):id,o.id(),input.date(),input.shift(),input.operatorId(),input.good(),input.scrap(),input.scrap()==0?null:input.scrapCategory(),input.scrap()==0?"":text(input.reason()));
        store.entries.save(e);store.orders.save(event(o,o.status(),old==null?"ENTRY_CREATED":"ENTRY_UPDATED",e.id()+": "+e.good()+" aprovadas, "+e.scrap()+" refugadas."));
        return e;
    }
    public synchronized Maintenance saveMaintenance(String id,MaintenanceInput input){
        if(id!=null)get(store.maintenance,id);
        linked(store.machines,input.machineId());
        if(input.status()==MaintenanceStatus.IN_PROGRESS){
            check(!activeOrders(input.machineId()).isEmpty(),"Pause a ordem antes de iniciar manutenção.");
            check(any(store.maintenance,m->!m.id().equals(id)&&m.machineId().equals(input.machineId())&&m.status()==MaintenanceStatus.IN_PROGRESS),"Já existe manutenção em execução.");
        }
        return store.maintenance.save(new Maintenance(id==null?id("MT"):id,input.machineId(),input.type(),input.date(),text(input.responsible()),text(input.description()),input.status()));
    }
    public synchronized Downtime startStop(StopInput input){
        linked(store.machines,input.machineId());
        check(any(store.downtimes,d->d.machineId().equals(input.machineId())&&d.endedAt()==null),"Já existe parada aberta para a máquina.");
        Instant now=clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        check(any(store.downtimes,d->d.machineId().equals(input.machineId())&&d.endedAt()!=null&&d.endedAt().isAfter(now)),"Horário anterior à última parada.");
        List<Order> active=activeOrders(input.machineId());
        check(active.size()>1,"Conflito de ordens em produção.");
        String id=id("PD"),orderId=active.isEmpty()?null:active.getFirst().id();
        Downtime d=new Downtime(id,input.machineId(),orderId,input.reason(),input.kind(),text(input.description()),now,null);
        if(orderId!=null)store.orders.save(event(active.getFirst(),OrderStatus.PAUSED,"STOP_STARTED",id+": "+d.description()));
        return store.downtimes.save(d);
    }
    public synchronized Downtime endStop(String id){
        Downtime d=get(store.downtimes,id);check(d.endedAt()!=null,"Parada já encerrada.");
        Instant now=clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);check(now.isBefore(d.startedAt()),"Horário de encerramento inválido.");
        Downtime ended=new Downtime(d.id(),d.machineId(),d.orderId(),d.reason(),d.kind(),d.description(),d.startedAt(),now);
        if(d.orderId()!=null){Order o=get(store.orders,d.orderId());store.orders.save(event(o,o.status(),"STOP_ENDED",id+": retomada manual necessária."));}
        return store.downtimes.save(ended);
    }
    public synchronized Period savePeriod(PeriodInput input){
        linked(store.machines,input.machineId());
        int hour=switch(input.shift()){case FIRST->6;case SECOND->14;case THIRD->22;};
        ZonedDateTime begin=input.date().atTime(hour,0).atZone(clock.getZone());
        ZonedDateTime end=begin.toLocalDateTime().plusHours(8).atZone(clock.getZone());
        require(Boolean.TRUE.equals(input.confirmed()),"Confirme a cobertura do turno.");
        require(Double.isFinite(input.idealRate())&&input.idealRate()>0,"Capacidade ideal inválida.");
        require(input.startAt().isBefore(input.endAt())&&!input.startAt().isBefore(begin.toInstant())&&!input.endAt().isAfter(end.toInstant()),"Janela planejada deve estar dentro do turno.");
        require(!end.toInstant().isAfter(clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS)),"Somente turnos encerrados podem ser apurados.");
        check(any(store.periods,p->p.machineId().equals(input.machineId())&&((p.date().equals(input.date())&&p.shift()==input.shift())||(p.startAt().isBefore(input.endAt())&&p.endAt().isAfter(input.startAt())))),"Apuração já existente ou sobreposta.");
        return store.periods.save(new Period(id("PER"),input.machineId(),input.date(),input.shift(),input.startAt(),input.endAt(),input.idealRate(),clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS)));
    }
    public synchronized void deleteSector(String id){get(store.sectors,id);check(any(store.machines,m->m.sectorId().equals(id))||any(store.operators,o->id.equals(o.sectorId())),"Setor possui vínculos.");store.sectors.delete(id);}
    public synchronized void deleteProduct(String id){get(store.products,id);check(any(store.orders,o->o.productId().equals(id)),"Produto possui ordens vinculadas.");store.products.delete(id);}
    public synchronized void deleteOperator(String id){get(store.operators,id);check(any(store.entries,e->e.operatorId().equals(id)),"Operador possui apontamentos.");store.operators.delete(id);}
    public synchronized void deleteMachine(String id){get(store.machines,id);check(any(store.orders,o->o.machineId().equals(id))||any(store.maintenance,m->m.machineId().equals(id))||any(store.downtimes,d->d.machineId().equals(id))||any(store.periods,p->p.machineId().equals(id)),"Máquina possui registros vinculados.");store.machines.delete(id);}
    public synchronized void deleteOrder(String id){Order o=get(store.orders,id);check(o.status()!=OrderStatus.PLANNED||any(store.entries,e->e.orderId().equals(id)),"Somente ordem planejada sem apontamentos pode ser excluída.");store.orders.delete(id);}
    public synchronized void deleteEntry(String id){Entry e=get(store.entries,id);Order o=get(store.orders,e.orderId());check(o.status()!=OrderStatus.IN_PROGRESS,"Apontamento exige ordem em produção.");store.entries.delete(id);store.orders.save(event(o,o.status(),"ENTRY_DELETED",id));}
    public synchronized void deleteMaintenance(String id){Maintenance m=get(store.maintenance,id);check(m.status()==MaintenanceStatus.IN_PROGRESS,"Conclua a manutenção antes de excluí-la.");store.maintenance.delete(id);}
    public synchronized void deletePeriod(String id){get(store.periods,id);store.periods.delete(id);}
    public synchronized Snapshot snapshot(){return new Snapshot(sectors(),products(),operators(),machines(),orders(),entries(),maintenance(),downtimes(),periods());}
    public record Snapshot(List<Sector> sectors,List<Product> products,List<Operator> operators,List<Machine> machines,List<Order> orders,List<Entry> entries,List<Maintenance> maintenance,List<Downtime> downtimes,List<Period> periods){}
}
