import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DataService } from './data.service';
import { day, totals, progress, referenceName, orderDeadline, maintenanceOverdue, machineAvailability, periodMetrics, summarizePeriods } from './models';
import { ICONS } from './icons';
@Component({imports:[DecimalPipe,RouterLink,ICONS],template:`
<section class="page-heading"><div><p class="eyebrow">ACOMPANHAMENTO OPERACIONAL</p><h1>Visão geral</h1><p>Acompanhe a produção e a situação dos equipamentos.</p></div><label class="period"><lucide-icon name="calendar-days" [size]="18"/><select aria-label="Período dos indicadores" [value]="period()" (change)="period.set(+$any($event.target).value)"><option value="7">Últimos 7 dias</option><option value="1">Hoje</option><option value="30">Últimos 30 dias</option></select></label></section>
<div class="kpi-grid">
  <article class="kpi"><div class="kpi-top"><span>Peças produzidas</span><span class="tile blue"><lucide-icon name="boxes" [size]="21"/></span></div><strong>{{summary().produced | number:'1.0-0'}}</strong><small>{{summary().good | number:'1.0-0'}} aprovadas no período</small></article>
  <article class="kpi"><div class="kpi-top"><span>Qualidade</span><span class="tile green"><lucide-icon name="package-check" [size]="21"/></span></div><strong>{{summary().quality===null?'—':(summary().quality | number:'1.1-1')+'%'}}</strong><small>Peças aprovadas / produzidas</small></article>
  <article class="kpi"><div class="kpi-top"><span>Máquinas disponíveis</span><span class="tile teal"><lucide-icon name="activity" [size]="21"/></span></div><strong>{{available()}}<span class="kpi-denom"> / {{data().machines.length}}</span></strong><small>{{inUse()}} em uso · {{unavailable()}} indisponíveis</small></article>
  <article class="kpi"><div class="kpi-top"><span>Refugos</span><span class="tile amber"><lucide-icon name="circle-alert" [size]="21"/></span></div><strong>{{summary().scrap | number:'1.0-0'}}</strong><small>{{summary().produced ? ((summary().scrap/summary().produced*100)|number:'1.1-1')+'% da produção':'Sem produção no período'}}</small></article>
</div>
<section class="attention-panel panel" aria-label="Atenção operacional">
  <div class="panel-header"><div><h2>Atenção operacional</h2><p>Prioridades atuais, independentemente do período selecionado</p></div><lucide-icon name="activity" [size]="20"/></div>
  <div class="attention-grid">
    <a class="attention-item" routerLink="/ordens" [queryParams]="{prazo:'atraso'}"><span class="tile red"><lucide-icon name="alert-triangle" [size]="19"/></span><div><span>Ordens atrasadas</span><strong>{{lateOrders()}}</strong></div><lucide-icon name="chevron-right" [size]="18"/></a>
    <a class="attention-item" routerLink="/ordens" [queryParams]="{prazo:'hoje'}"><span class="tile amber"><lucide-icon name="calendar-clock" [size]="19"/></span><div><span>Vencem hoje</span><strong>{{dueToday()}}</strong></div><lucide-icon name="chevron-right" [size]="18"/></a>
    <a class="attention-item" routerLink="/maquinas" [queryParams]="{status:'Parada'}"><span class="tile blue"><lucide-icon name="factory" [size]="19"/></span><div><span>Máquinas paradas</span><strong>{{stopped()}}</strong></div><lucide-icon name="chevron-right" [size]="18"/></a>
    <a class="attention-item" routerLink="/manutencao" [queryParams]="{prazo:'atraso'}"><span class="tile amber"><lucide-icon name="wrench" [size]="19"/></span><div><span>Manutenções atrasadas</span><strong>{{lateMaintenance()}}</strong></div><lucide-icon name="chevron-right" [size]="18"/></a>
  </div>
</section>
<div class="dashboard-shortcuts"><a class="attention-item" routerLink="/paradas"><span class="tile red"><lucide-icon name="clock-3" [size]="19"/></span><div><span>Paradas abertas</span><strong>{{openStops()}}</strong></div><lucide-icon name="chevron-right" [size]="18"/></a><a class="attention-item" routerLink="/qualidade"><span class="tile green"><lucide-icon name="package-check" [size]="19"/></span><div><span>Análise de qualidade</span><strong class="shortcut-label">Ver refugos</strong></div><lucide-icon name="chevron-right" [size]="18"/></a><a class="attention-item" routerLink="/indicadores"><span class="tile blue"><lucide-icon name="trending-up" [size]="19"/></span><div><span>OEE apurado</span><strong>{{oee()===null?'—':(oee()|number:'1.1-1')+'%'}}</strong></div><lucide-icon name="chevron-right" [size]="18"/></a></div>
<div class="dashboard-grid">
  <article class="panel chart-panel"><div class="panel-header"><div><h2>Produção por dia</h2><p>Total apontado no período</p></div><div class="legend"><span><i class="good-key"></i> Aprovadas</span><span><i class="scrap-key"></i> Refugos</span></div></div>
    <div class="chart-scroll"><div class="chart" role="group" aria-label="Gráfico de peças aprovadas e refugos por dia"><div class="axis">@for(tick of ticks(); track $index){<span>{{tick|number:'1.0-0'}}</span>}</div><div class="plot" [style.min-width.px]="days().length*40"><div class="gridlines"><i></i><i></i><i></i><i></i><i></i></div><div class="bars">@for(d of days();track d.date){<div class="bar-group"><div class="bar-track" tabindex="0" [attr.aria-label]="d.date + ': '+d.good+' aprovadas, '+d.scrap+' refugos'" [title]="d.date + ' • '+d.good+' aprovadas • '+d.scrap+' refugos'"><div class="bar-stack" [style.height.%]="(d.good+d.scrap)/max()*100"><div class="bar-scrap" [style.flex-grow]="d.scrap"></div><div class="bar-good" [style.flex-grow]="d.good"></div></div></div><span>{{d.label}}</span></div>}</div></div></div></div>
  </article>
  <article class="panel"><div class="panel-header"><div><h2>Disponibilidade das máquinas</h2><p>Considera ordens, paradas e manutenções em execução</p></div></div>
    <div class="donut-wrap"><div class="donut" [style.background]="donut()" role="img" [attr.aria-label]="available()+' de '+data().machines.length+' máquinas disponíveis'"><div><strong>{{data().machines.length}}</strong><small>Máquinas</small></div></div></div>
    <div class="status-legend">@for(s of machineStats();track s.label){<div><a class="record-link" routerLink="/maquinas" [queryParams]="{disponibilidade:s.label}"><i [style.background]="s.color"></i> {{s.label}}</a><b>{{s.count}}</b><small>{{data().machines.length ? (s.count/data().machines.length*100|number:'1.0-0') : 0}}%</small></div>}</div>
    <a class="text-link" routerLink="/maquinas">Ver equipamentos <lucide-icon name="arrow-right" [size]="16"/></a>
  </article>
  <article class="panel"><div class="panel-header"><div><h2>Ordens em andamento</h2><p>Progresso por peças aprovadas</p></div><a class="text-link" routerLink="/ordens">Ver todas <lucide-icon name="arrow-right" [size]="15"/></a></div>
    <div class="order-list">@for(o of activeOrders();track o.id){<div class="order-line"><div><a class="record-link" [routerLink]="['/ordens',o.id]">{{productName(o.productId)}}</a><small>{{o.id}} · {{machineName(o.machineId)}} · {{o.status}}</small></div><div class="progress-block"><span>{{orderProgress(o) | number:'1.0-0'}}%</span><div class="progress"><i [style.width.%]="clamp(orderProgress(o))"></i></div></div></div>}@empty{<p class="empty">Nenhuma ordem em andamento.</p>}</div>
  </article>
  <article class="panel"><div class="panel-header"><div><h2>Manutenções pendentes</h2><p>Agendadas e em execução</p></div><a class="text-link" routerLink="/manutencao">Ver todas <lucide-icon name="arrow-right" [size]="15"/></a></div>
    <div class="maintenance-list">@for(m of pending();track m.id){<div class="maintenance-line"><span class="tile amber"><lucide-icon name="wrench" [size]="18"/></span><div><a class="record-link" [routerLink]="['/maquinas',m.machineId]">{{machineName(m.machineId)}}</a><small>{{m.type}} · {{m.date.split('-').reverse().join('/')}}</small></div><span class="badge" [class.warning]="m.status==='Em execução'" [class.neutral]="m.status==='Agendada'">{{m.status}}</span></div>}@empty{<p class="empty">Nenhuma manutenção pendente.</p>}</div>
  </article>
</div>
<div class="info-note"><lucide-icon name="circle-alert" [size]="17"/> Os indicadores são calculados a partir dos apontamentos registrados. O OEE considera apenas turnos apurados e válidos no período; consulte Indicadores para verificar a cobertura.</div>
`})
export class DashboardComponent {
  oee=computed(()=>summarizePeriods(this.data().periods.filter(p=>p.date>=day(1-this.period())&&p.date<=day()).map(p=>periodMetrics(this.data(),p))).oee);
  openStops=computed(()=>this.data().downtimes.filter(d=>!d.endedAt).length);
  private store=inject(DataService);
  data=this.store.data;
  period=signal(7);
  entries=computed(()=>this.data().entries.filter(e=>e.date>=day(1-this.period())&&e.date<=day()));
  summary=computed(()=>totals(this.entries()));
  available=computed(()=>this.data().machines.filter(m=>machineAvailability(this.data(),m.id)==='Disponível').length);
  inUse=computed(()=>this.data().machines.filter(m=>machineAvailability(this.data(),m.id)==='Em uso').length);
  unavailable=computed(()=>this.data().machines.filter(m=>machineAvailability(this.data(),m.id)==='Indisponível').length);
  days=computed(()=>Array.from({length:this.period()},(_,i)=>{const date=day(i-this.period()+1);return {date,label:date.slice(8)+'/'+date.slice(5,7),...totals(this.entries().filter(e=>e.date===date))};}));
  max=computed(()=>Math.max(100,Math.ceil(Math.max(...this.days().map(d=>d.produced))/100)*100));
  ticks=computed(()=>[1,.75,.5,.25,0].map(x=>x*this.max()));
  machineStats=computed(()=>[{label:'Disponível',color:'#159870'},{label:'Em uso',color:'#3471d8'},{label:'Indisponível',color:'#e05b60'}].map(s=>({...s,count:this.data().machines.filter(m=>machineAvailability(this.data(),m.id)===s.label).length})));
  donut=computed(()=>{const n=this.data().machines.length;if(!n)return '#e6ebf2';const a=this.machineStats()[0].count/n*100,b=a+this.machineStats()[1].count/n*100;return 'conic-gradient(#159870 0% '+a+'%, #3471d8 '+a+'% '+b+'%, #e05b60 '+b+'% 100%)';});
  lateOrders=computed(()=>this.data().orders.filter(o=>orderDeadline(o)==='Atrasada').length);
  dueToday=computed(()=>this.data().orders.filter(o=>orderDeadline(o)==='Vence hoje').length);
  stopped=computed(()=>this.data().machines.filter(m=>m.status==='Parada').length);
  lateMaintenance=computed(()=>this.data().maintenance.filter(m=>maintenanceOverdue(m)).length);
  activeOrders=computed(()=>this.data().orders.filter(o=>o.status==='Em produção'||o.status==='Pausada').slice(0,5));
  pending=computed(()=>this.data().maintenance.filter(m=>m.status!=='Concluída').sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5));
  productName(id:string){return referenceName(this.data(),'products',id);}
  machineName(id:string){return this.data().machines.find(m=>m.id===id)?.name??id;}
  orderProgress(o:Parameters<typeof progress>[0]){return progress(o,this.data().entries);}
  clamp(n:number){return Math.max(0,Math.min(n,100));}
}
