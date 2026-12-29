package br.com.gestaoproducao.config;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.service.IndustrialService;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.*;
import java.time.*;

@Configuration
public class DemoData {
    @Bean
    @ConditionalOnProperty(name="app.seed",havingValue="true",matchIfMissing=true)
    ApplicationRunner demo(IndustrialService s,Clock clock){return args->{
        if(!s.sectors().isEmpty())return;
        Sector machining=s.saveSector(null,new SectorInput("Usinagem","Setor de demonstração",CatalogStatus.ACTIVE));
        Sector stamping=s.saveSector(null,new SectorInput("Estamparia","Setor de demonstração",CatalogStatus.ACTIVE));
        Product part=s.saveProduct(null,new ProductInput("P-001","Eixo de transmissão","Peça fictícia",CatalogStatus.ACTIVE));
        Product bracket=s.saveProduct(null,new ProductInput("P-002","Suporte de fixação","Peça fictícia",CatalogStatus.ACTIVE));
        Operator op=s.saveOperator(null,new OperatorInput("1001","Operador de demonstração",machining.id(),CatalogStatus.ACTIVE));
        Machine lathe=s.saveMachine(null,new MachineInput("Torno CNC 01",machining.id(),MachineStatus.OPERATING,120));
        Machine press=s.saveMachine(null,new MachineInput("Prensa hidráulica 01",stamping.id(),MachineStatus.OPERATING,180));
        Machine repair=s.saveMachine(null,new MachineInput("Centro de usinagem",machining.id(),MachineStatus.MAINTENANCE,85));
        LocalDate today=LocalDate.now(clock);
        Order order=s.saveOrder(null,new OrderInput(part.id(),lathe.id(),500,today.plusDays(2),Priority.HIGH));
        s.transition(order.id(),new TransitionInput(Action.START,"Demonstração"));
        int hour=LocalTime.now(clock).getHour();
        LocalDate shiftDate=hour<6?today.minusDays(1):today;
        Shift shift=hour<6||hour>=22?Shift.THIRD:hour<14?Shift.FIRST:Shift.SECOND;
        s.saveEntry(null,new EntryInput(order.id(),shiftDate,shift,op.id(),100,5,ScrapCategory.DIMENSIONAL,"Exemplo de desvio"));
        s.saveOrder(null,new OrderInput(bracket.id(),press.id(),600,today.plusDays(3),Priority.NORMAL));
        s.saveMaintenance(null,new MaintenanceInput(repair.id(),MaintenanceType.CORRECTIVE,today,"Equipe mecânica","Inspeção demonstrativa",MaintenanceStatus.IN_PROGRESS));
    };}
}
