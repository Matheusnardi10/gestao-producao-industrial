package br.com.gestaoproducao.service;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.domain.Domain.Period;
import br.com.gestaoproducao.service.IndustrialService.Snapshot;
import org.springframework.stereotype.Service;
import java.time.*;
import java.util.*;

@Service
public class IndicatorService {
    private final IndustrialService industrial;
    private final Clock clock;
    public IndicatorService(IndustrialService industrial,Clock clock){this.industrial=industrial;this.clock=clock;}
    public record Metrics(Period period, double plannedMinutes,double downtimeMinutes,double operatingMinutes,
                          long good,long scrap,long produced,double idealTotalMinutes,double idealGoodMinutes,
                          Double availability,Double performance,Double quality,Double oee,String issue,
                          long failures,long repairs,double repairMinutes,Double mtbf,Double mttr){}
    public record Summary(int valid,int excluded,double plannedMinutes,double downtimeMinutes,double operatingMinutes,
                          Double availability,Double performance,Double quality,Double oee,long failures,long repairs,Double mtbf,Double mttr){}
    public record Report(Summary summary,List<Metrics> periods){}
    private record Interval(Instant start,Instant end){}
    private static double minutes(Instant start,Instant end){return Duration.between(start,end).toMillis()/60000.0;}
    private static Double ratio(double a,double b){return b>0?a*100/b:null;}
    private static Double average(double a,long b){return b>0?a/b:null;}
    private static Instant min(Instant a,Instant b){return a.isBefore(b)?a:b;}
    private static Instant max(Instant a,Instant b){return a.isAfter(b)?a:b;}
    public Metrics compute(Snapshot s,Period p){
        Instant now=clock.instant();double planned=minutes(p.startAt(),p.endAt());
        Set<String> orders=new HashSet<>();s.orders().stream().filter(o->o.machineId().equals(p.machineId())).forEach(o->orders.add(o.id()));
        List<Entry> entries=s.entries().stream().filter(e->orders.contains(e.orderId())&&e.date().equals(p.date())&&e.shift()==p.shift()).toList();
        long good=entries.stream().mapToLong(Entry::good).sum(),scrap=entries.stream().mapToLong(Entry::scrap).sum(),total=good+scrap;
        List<Downtime> stops=s.downtimes().stream().filter(d->d.machineId().equals(p.machineId())).toList();
        List<Downtime> overlapping=stops.stream().filter(d->d.startedAt().isBefore(p.endAt())&&(d.endedAt()==null?now:d.endedAt()).isAfter(p.startAt())).toList();
        List<Interval> intervals=overlapping.stream().map(d->new Interval(max(d.startedAt(),p.startAt()),min(d.endedAt()==null?now:d.endedAt(),p.endAt()))).filter(i->i.start().isBefore(i.end())).sorted(Comparator.comparing(Interval::start)).toList();
        double down=0;Instant start=null,end=null;
        for(Interval i:intervals){if(start==null){start=i.start();end=i.end();}else if(i.start().isAfter(end)){down+=minutes(start,end);start=i.start();end=i.end();}else end=max(end,i.end());}
        if(start!=null)down+=minutes(start,end);
        double run=Math.max(0,planned-down),idealTotal=total*60.0/p.idealRate(),idealGood=good*60.0/p.idealRate();
        String issue=overlapping.stream().anyMatch(d->d.endedAt()==null)?"Parada em aberto no intervalo.":idealTotal>run+1e-8?"Produção acima da capacidade ideal.":null;
        List<Downtime> failures=stops.stream().filter(d->d.kind()==StopKind.UNPLANNED&&(d.reason()==StopReason.MECHANICAL||d.reason()==StopReason.ELECTRICAL)&&!d.startedAt().isBefore(p.startAt())&&d.startedAt().isBefore(p.endAt())).toList();
        List<Downtime> repairs=failures.stream().filter(d->d.endedAt()!=null).toList();
        double repairMinutes=repairs.stream().mapToDouble(d->minutes(d.startedAt(),d.endedAt())).sum();
        return new Metrics(p,planned,down,run,good,scrap,total,idealTotal,idealGood,ratio(run,planned),ratio(idealTotal,run),ratio(good,total),issue==null?ratio(idealGood,planned):null,issue,failures.size(),repairs.size(),repairMinutes,average(run,failures.size()),average(repairMinutes,repairs.size()));
    }
    public Report report(String machineId,LocalDate from,LocalDate to,Shift shift){
        if(from!=null&&to!=null&&from.isAfter(to))throw BusinessException.invalid("Data inicial posterior à final.");
        Snapshot s=industrial.snapshot();
        if(machineId!=null&&s.machines().stream().noneMatch(m->m.id().equals(machineId)))throw BusinessException.notFound("Máquina não encontrada.");
        List<Metrics> rows=s.periods().stream().filter(p->(machineId==null||p.machineId().equals(machineId))&&(from==null||!p.date().isBefore(from))&&(to==null||!p.date().isAfter(to))&&(shift==null||p.shift()==shift)).map(p->compute(s,p)).toList();
        List<Metrics> valid=rows.stream().filter(m->m.oee()!=null).toList();
        double planned=valid.stream().mapToDouble(Metrics::plannedMinutes).sum(),down=valid.stream().mapToDouble(Metrics::downtimeMinutes).sum(),run=valid.stream().mapToDouble(Metrics::operatingMinutes).sum(),idealTotal=valid.stream().mapToDouble(Metrics::idealTotalMinutes).sum(),idealGood=valid.stream().mapToDouble(Metrics::idealGoodMinutes).sum(),repairTime=valid.stream().mapToDouble(Metrics::repairMinutes).sum();
        long failures=valid.stream().mapToLong(Metrics::failures).sum(),repairs=valid.stream().mapToLong(Metrics::repairs).sum();
        return new Report(new Summary(valid.size(),rows.size()-valid.size(),planned,down,run,ratio(run,planned),ratio(idealTotal,run),ratio(idealGood,idealTotal),ratio(idealGood,planned),failures,repairs,average(run,failures),average(repairTime,repairs)),rows);
    }
}
