package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.service.IndustrialService;
import br.com.gestaoproducao.service.IndicatorService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class OperationsController {
    private final IndustrialService service;
    private final IndicatorService indicators;
    public OperationsController(IndustrialService service,IndicatorService indicators){this.service=service;this.indicators=indicators;}
    @GetMapping("/saude")
    public Map<String,String> health(){return Map.of("status","UP","version","0.8.0-SNAPSHOT","storage",service.storage());}
    @GetMapping("/snapshot")
    public IndustrialService.Snapshot snapshot(){return service.snapshot();}
    @GetMapping("/paradas")
    public List<Downtime> stops(){return service.downtimes();}
    @GetMapping("/paradas/{id}")
    public Downtime stop(@PathVariable String id){return service.downtime(id);}
    @PostMapping("/paradas")
    @ResponseStatus(HttpStatus.CREATED)
    public Downtime startStop(@Valid @RequestBody StopInput input){return service.startStop(input);}
    @PostMapping("/paradas/{id}/encerrar")
    public Downtime endStop(@PathVariable String id){return service.endStop(id);}
    @GetMapping("/apuracoes")
    public List<Period> periods(){return service.periods();}
    @GetMapping("/apuracoes/{id}")
    public Period period(@PathVariable String id){return service.period(id);}
    @PostMapping("/apuracoes")
    @ResponseStatus(HttpStatus.CREATED)
    public Period createPeriod(@Valid @RequestBody PeriodInput input){return service.savePeriod(input);}
    @DeleteMapping("/apuracoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePeriod(@PathVariable String id){service.deletePeriod(id);}
    @GetMapping("/indicadores")
    public IndicatorService.Report indicators(@RequestParam(required=false) String machineId,
         @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
         @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
         @RequestParam(required=false) Shift shift){return indicators.report(machineId,from,to,shift);}
}
