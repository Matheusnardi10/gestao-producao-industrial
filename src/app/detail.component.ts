import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { DataService } from './data.service';
import { ICONS } from './icons';
import { orderDeadline, orderMetrics, progress, referenceName } from './models';
@Component({imports:[DecimalPipe,RouterLink,ICONS],template:`
@if(kind()==='order'){
  @if(order();as o){
    <a class="back-link" routerLink="/ordens"><lucide-icon name="arrow-left" [size]="17"/> Ordens de produção</a>
    <section class="page-heading detail-heading"><div><div class="detail-id">{{o.id}} <span class="badge" [class]="tone(o.status)">{{o.status}}</span></div><h1>{{productName(o.productId)}}</h1><p>{{machineName(o.machineId)}} · Entrega em {{date(o.due)}}</p></div><a class="primary" routerLink="/apontamentos" [queryParams]="{nova:o.id}"><lucide-icon name="plus" [size]="18"/> Novo apontamento</a></section>
    @if(deadline(o)==='Atrasada'||deadline(o)==='Vence hoje'||deadline(o)==='Vence amanhã'){<div class="deadline-banner" [class.late]="deadline(o)==='Atrasada'"><lucide-icon name="calendar-clock" [size]="20"/><strong>{{deadline(o)}}</strong><span>Prazo previsto: {{date(o.due)}}.</span></div>}
    <div class="kpi-grid">
      <article class="kpi"><div class="kpi-top">Meta de produção<span class="tile blue"><lucide-icon name="clipboard-list" [size]="20"/></span></div><strong>{{o.target|number}}</strong><small>Peças aprovadas previstas</small></article>
      <article class="kpi"><div class="kpi-top">Aprovadas<span class="tile green"><lucide-icon name="package-check" [size]="20"/></span></div><strong>{{metrics()?.good|number}}</strong><small>{{metrics()?.progress|number:'1.0-1'}}% da meta</small></article>
      <article class="kpi"><div class="kpi-top">Restantes<span class="tile teal"><lucide-icon name="boxes" [size]="20"/></span></div><strong>{{metrics()?.remaining|number}}</strong><small>Peças para atingir a meta</small></article>
      <article class="kpi"><div class="kpi-top">Refugos<span class="tile amber"><lucide-icon name="circle-alert" [size]="20"/></span></div><strong>{{metrics()?.scrap|number}}</strong><small>Qualidade: {{metrics()?.quality==null?'—':(metrics()?.quality|number:'1.1-1')+'%'}}</small></article>
    </div>
    <div class="detail-columns">
      <article class="panel"><div class="panel-header"><div><h2>Andamento da ordem</h2><p>Produção acumulada de peças aprovadas</p></div><strong class="progress-value">{{metrics()?.progress|number:'1.0-1'}}%</strong></div><div class="progress large"><i [style.width.%]="clamp(metrics()?.progress??0)"></i></div><div class="detail-progress-label"><span>{{metrics()?.good|number}} aprovadas</span><span>{{o.target|number}} meta</span></div><div class="detail-facts"><div><small>Prioridade</small><span class="badge" [class]="tone(o.priority)">{{o.priority}}</span></div><div><small>Equipamento</small><a class="text-link" [routerLink]="['/maquinas',o.machineId]">{{machineName(o.machineId)}} <lucide-icon name="arrow-right" [size]="14"/></a></div></div></article>
      <article class="panel"><div class="panel-header"><div><h2>Qualidade da produção</h2><p>Total de {{metrics()?.produced|number}} peças processadas</p></div></div><div class="quality-bar" [class.no-production]="!metrics()?.produced"><i [style.width.%]="metrics()?.quality??0"></i></div><div class="quality-legend"><span><i class="quality-good"></i>Aprovadas <b>{{metrics()?.good|number}}</b></span><span><i class="quality-bad"></i>Refugos <b>{{metrics()?.scrap|number}}</b></span></div><div class="detail-facts"><div><small>Apontamentos registrados</small><strong>{{entries().length}}</strong></div><div><small>Taxa de qualidade</small><strong>{{metrics()?.quality==null?'—':(metrics()?.quality|number:'1.1-1')+'%'}}</strong></div></div></article>
    </div>
    <article class="panel history-panel"><div class="panel-header"><div><h2>Histórico de apontamentos</h2><p>Registros vinculados a {{o.id}}</p></div><a class="text-link" routerLink="/apontamentos" [queryParams]="{vinculo:o.id}">Gerenciar <lucide-icon name="arrow-right" [size]="16"/></a></div>
    <div class="table-scroll"><table class="responsive-table"><thead><tr><th>Data</th><th>Apontamento</th><th>Operador / turno</th><th>Aprovadas</th><th>Refugos</th><th>Motivo</th></tr></thead><tbody>@for(e of entries();track e.id){<tr><td data-label="Data">{{date(e.date)}}</td><td data-label="Apontamento"><strong>{{e.id}}</strong></td><td data-label="Operador / turno">{{operatorName(e.operatorId)}}<small>{{e.shift}}</small></td><td data-label="Aprovadas" class="good-text">{{e.good|number}}</td><td data-label="Refugos">{{e.scrap|number}}</td><td data-label="Motivo">{{e.reason||'—'}}</td></tr>}@empty{<tr><td colspan="6" class="empty">Nenhum apontamento registrado.</td></tr>}</tbody></table></div></article>
  }@else{<article class="panel empty"><h2>Ordem não encontrada</h2><p>O registro pode ter sido excluído.</p><a class="text-link" routerLink="/ordens">Voltar para ordens</a></article>}
}@else{
  @if(machine();as m){
    <a class="back-link" routerLink="/maquinas"><lucide-icon name="arrow-left" [size]="17"/> Máquinas</a>
    <section class="page-heading detail-heading"><div><div class="detail-id">{{m.id}} <span class="badge" [class]="tone(m.status)">{{m.status}}</span></div><h1>{{m.name}}</h1><p>{{sectorName(m.sectorId)}} · Capacidade de {{m.capacity|number}} peças/hora</p></div><a class="primary" routerLink="/manutencao" [queryParams]="{nova:m.id}"><lucide-icon name="plus" [size]="18"/> Nova manutenção</a></section>
    <div class="kpi-grid"><article class="kpi"><div class="kpi-top">Capacidade nominal<span class="tile blue"><lucide-icon name="activity" [size]="20"/></span></div><strong>{{m.capacity|number}}</strong><small>Peças/hora cadastradas</small></article><article class="kpi"><div class="kpi-top">Ordens vinculadas<span class="tile teal"><lucide-icon name="clipboard-list" [size]="20"/></span></div><strong>{{machineOrders().length}}</strong><small>Todos os status</small></article><article class="kpi"><div class="kpi-top">Ordens abertas<span class="tile green"><lucide-icon name="boxes" [size]="20"/></span></div><strong>{{openOrders()}}</strong><small>Planejadas ou em produção</small></article><article class="kpi"><div class="kpi-top">Manutenções pendentes<span class="tile amber"><lucide-icon name="wrench" [size]="20"/></span></div><strong>{{pendingMaintenance()}}</strong><small>Agendadas ou em execução</small></article></div>
    <article class="panel history-panel"><div class="panel-header"><div><h2>Ordens de produção</h2><p>Ordens atualmente associadas ao equipamento</p></div><a class="text-link" routerLink="/ordens" [queryParams]="{vinculo:m.id}">Gerenciar <lucide-icon name="arrow-right" [size]="16"/></a></div><div class="table-scroll"><table class="responsive-table"><thead><tr><th>Ordem / produto</th><th>Prazo</th><th>Progresso</th><th>Status</th></tr></thead><tbody>@for(o of machineOrders();track o.id){<tr><td data-label="Ordem / produto"><a class="record-link" [routerLink]="['/ordens',o.id]">{{productName(o.productId)}}</a><small>{{o.id}}</small></td><td data-label="Prazo">{{date(o.due)}}</td><td data-label="Progresso">{{orderProgress(o)|number:'1.0-1'}}%</td><td data-label="Status"><span class="badge" [class]="tone(o.status)">{{o.status}}</span></td></tr>}@empty{<tr><td colspan="4" class="empty">Nenhuma ordem vinculada.</td></tr>}</tbody></table></div></article>
    <article class="panel history-panel"><div class="panel-header"><div><h2>Histórico de manutenção</h2><p>Intervenções registradas neste equipamento</p></div><a class="text-link" routerLink="/manutencao" [queryParams]="{vinculo:m.id}">Gerenciar <lucide-icon name="arrow-right" [size]="16"/></a></div><div class="table-scroll"><table class="responsive-table"><thead><tr><th>Serviço</th><th>Data</th><th>Tipo</th><th>Responsável</th><th>Status</th></tr></thead><tbody>@for(item of maintenance();track item.id){<tr><td data-label="Serviço"><strong>{{item.description}}</strong><small>{{item.id}}</small></td><td data-label="Data">{{date(item.date)}}</td><td data-label="Tipo">{{item.type}}</td><td data-label="Responsável">{{item.responsible}}</td><td data-label="Status"><span class="badge" [class]="tone(item.status)">{{item.status}}</span></td></tr>}@empty{<tr><td colspan="5" class="empty">Nenhuma manutenção registrada.</td></tr>}</tbody></table></div></article>
  }@else{<article class="panel empty"><h2>Máquina não encontrada</h2><p>O registro pode ter sido excluído.</p><a class="text-link" routerLink="/maquinas">Voltar para máquinas</a></article>}
}
`})
export class DetailComponent {
  private route=inject(ActivatedRoute);
  private store=inject(DataService);
  private params=toSignal(this.route.paramMap,{initialValue:this.route.snapshot.paramMap});
  private routeData=toSignal(this.route.data,{initialValue:this.route.snapshot.data});
  kind=computed(()=>this.routeData()['kind']);
  id=computed(()=>this.params().get('id'));
  data=this.store.data;
  order=computed(()=>this.data().orders.find(o=>o.id===this.id()));
  machine=computed(()=>this.data().machines.find(m=>m.id===this.id()));
  entries=computed(()=>this.data().entries.filter(e=>e.orderId===this.id()).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)));
  metrics=computed(()=>{const o=this.order();return o?orderMetrics(o,this.data().entries):null;});
  machineOrders=computed(()=>this.data().orders.filter(o=>o.machineId===this.id()));
  openOrders=computed(()=>this.machineOrders().filter(o=>o.status!=='Concluída').length);
  maintenance=computed(()=>this.data().maintenance.filter(m=>m.machineId===this.id()).sort((a,b)=>b.date.localeCompare(a.date)));
  pendingMaintenance=computed(()=>this.maintenance().filter(m=>m.status!=='Concluída').length);
  productName(id:string){return referenceName(this.data(),'products',id);}
  sectorName(id:string){return referenceName(this.data(),'sectors',id);}
  operatorName(id:string){return referenceName(this.data(),'operators',id);}
  machineName(id:string){return this.data().machines.find(m=>m.id===id)?.name??id;}
  orderProgress(o:Parameters<typeof progress>[0]){return progress(o,this.data().entries);}
  deadline=orderDeadline;
  date(d:string){return d.split('-').reverse().join('/');}
  clamp(n:number){return Math.max(0,Math.min(n,100));}
  tone(s:string){return ['Operando','Concluída'].includes(s)?'positive':['Manutenção','Em execução','Alta'].includes(s)?'warning':['Parada','Urgente'].includes(s)?'negative':s==='Em produção'?'active-tone':'neutral';}
}
