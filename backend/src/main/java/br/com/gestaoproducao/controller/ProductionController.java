package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.service.IndustrialService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ProductionController {
    private final IndustrialService service;
    public ProductionController(IndustrialService service){this.service=service;}

    @GetMapping("/maquinas")
    public List<Machine> listMachine(){return service.machines();}
    @GetMapping("/maquinas/{id}")
    public Machine getMachine(@PathVariable String id){return service.machine(id);}
    @PostMapping("/maquinas")
    @ResponseStatus(HttpStatus.CREATED)
    public Machine createMachine(@Valid @RequestBody MachineInput input){return service.saveMachine(null,input);}
    @PutMapping("/maquinas/{id}")
    public Machine updateMachine(@PathVariable String id,@Valid @RequestBody MachineInput input){return service.saveMachine(id,input);}
    @DeleteMapping("/maquinas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMachine(@PathVariable String id){service.deleteMachine(id);}

    @GetMapping("/ordens")
    public List<Order> listOrder(){return service.orders();}
    @GetMapping("/ordens/{id}")
    public Order getOrder(@PathVariable String id){return service.order(id);}
    @PostMapping("/ordens")
    @ResponseStatus(HttpStatus.CREATED)
    public Order createOrder(@Valid @RequestBody OrderInput input){return service.saveOrder(null,input);}
    @PutMapping("/ordens/{id}")
    public Order updateOrder(@PathVariable String id,@Valid @RequestBody OrderInput input){return service.saveOrder(id,input);}
    @DeleteMapping("/ordens/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteOrder(@PathVariable String id){service.deleteOrder(id);}

    @GetMapping("/apontamentos")
    public List<Entry> listEntry(){return service.entries();}
    @GetMapping("/apontamentos/{id}")
    public Entry getEntry(@PathVariable String id){return service.entry(id);}
    @PostMapping("/apontamentos")
    @ResponseStatus(HttpStatus.CREATED)
    public Entry createEntry(@Valid @RequestBody EntryInput input){return service.saveEntry(null,input);}
    @PutMapping("/apontamentos/{id}")
    public Entry updateEntry(@PathVariable String id,@Valid @RequestBody EntryInput input){return service.saveEntry(id,input);}
    @DeleteMapping("/apontamentos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEntry(@PathVariable String id){service.deleteEntry(id);}

    @GetMapping("/manutencoes")
    public List<Maintenance> listMaintenance(){return service.maintenance();}
    @GetMapping("/manutencoes/{id}")
    public Maintenance getMaintenance(@PathVariable String id){return service.maintenance(id);}
    @PostMapping("/manutencoes")
    @ResponseStatus(HttpStatus.CREATED)
    public Maintenance createMaintenance(@Valid @RequestBody MaintenanceInput input){return service.saveMaintenance(null,input);}
    @PutMapping("/manutencoes/{id}")
    public Maintenance updateMaintenance(@PathVariable String id,@Valid @RequestBody MaintenanceInput input){return service.saveMaintenance(id,input);}
    @DeleteMapping("/manutencoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMaintenance(@PathVariable String id){service.deleteMaintenance(id);}

    @GetMapping("/maquinas/{id}/disponibilidade")
    public Availability availability(@PathVariable String id){return service.availability(id);}
    @GetMapping("/ordens/{id}/totais")
    public ProductionTotals totals(@PathVariable String id){return service.orderTotals(id);}
    @PostMapping("/ordens/{id}/transicoes")
    public Order transition(@PathVariable String id,@Valid @RequestBody TransitionInput input){return service.transition(id,input);}
}
