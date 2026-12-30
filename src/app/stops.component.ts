import { Component, computed, signal, inject, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DataService } from './data.service';
import { STOP_REASONS, NewDowntime, downtimeSeconds, durationLabel, Downtime } from './models';
import { ICONS } from './icons';

@Component({imports:[FormsModule,DatePipe,RouterLink,ICONS],template:`
<section class="page-heading"><div><p class="eyebrow">GESTÃO OPERACIONAL</p><h1>Paradas de máquinas</h1><p>Registre interrupções e acompanhe o tempo de indisponibilidade.</p></div>@if(store.canLog()){<button class="primary" (click)="showForm.set(!showForm());error.set('')"><lucide-icon name="plus" [size]="18"/>{{showForm()?'Fechar formulário':'Registrar parada'}}</button>}</section>
@if(notice()){<div class="notice" role="status">{{notice()}}</div>}
@if(error()){<div class="error-toast" role="alert">{{error()}}</div>}
@if(showForm()&&store.canLog()){
<article class="panel stop-form"><div class="panel-header"><div><h2>Nova parada</h2><p>O horário de início será registrado automaticamente.</p></div></div>
<form #f="ngForm" (ngSubmit)="start()"><div class="form-grid">
<label>Máquina *<select name="machine" [(ngModel)]="draft.machineId" required><option value="">Selecione</option>@for(m of data().machines;track m.id){<option [value]="m.id">{{m.name}}</option>}</select></label>
<label>Tipo *<select name="kind" [(ngModel)]="draft.kind" required><option>Não planejada</option><option>Planejada</option></select></label>
<label>Motivo *<select name="reason" [(ngModel)]="draft.reason" required>@for(r of reasons;track r){<option>{{r}}</option>}</select></label>
<label class="span-two">Descrição *<textarea name="description" [(ngModel)]="draft.description" rows="2" required placeholder="Descreva a ocorrência"></textarea></label>
</div><p class="form-context"><lucide-icon name="circle-alert" [size]="17"/> Uma ordem ativa será pausada. Após encerrar a parada, retome a ordem manualmente.</p><div class="dialog-footer"><button type="button" class="secondary" (click)="showForm.set(false);error.set('')">Cancelar</button><button class="primary" type="submit" [disabled]="store.busy()||f.invalid">Iniciar parada</button></div></form></article>}
<div class="kpi-grid">
<article class="kpi"><div class="kpi-top"><span>Paradas abertas</span><span class="tile red"><lucide-icon name="pause" [size]="19"/></span></div><strong>{{openCount()}}</strong><small>Nas máquinas filtradas</small></article>
<article class="kpi"><div class="kpi-top"><span>Encerradas</span><span class="tile green"><lucide-icon name="check-circle-2" [size]="19"/></span></div><strong>{{closedCount()}}</strong><small>Registros encerrados</small></article>
<article class="kpi"><div class="kpi-top"><span>Tempo encerrado</span><span class="tile blue"><lucide-icon name="clock-3" [size]="19"/></span></div><strong class="duration-value">{{duration(totalClosed())}}</strong><small>Soma das durações registradas</small></article>
<article class="kpi"><div class="kpi-top"><span>Tempo em aberto</span><span class="tile amber"><lucide-icon name="activity" [size]="19"/></span></div><strong class="duration-value">{{duration(totalOpen())}}</strong><small>Soma atual das interrupções</small></article>
</div>
<article class="panel records-panel"><div class="advanced-filters"><label>Máquina<select aria-label="Máquina" [ngModel]="machine()" (ngModelChange)="machine.set($event)"><option value="">Todas</option>@for(m of data().machines;track m.id){<option [value]="m.id">{{m.name}}</option>}</select></label><label>Situação<select aria-label="Situação" [ngModel]="status()" (ngModelChange)="status.set($event)"><option value="">Todas</option><option value="open">Aberta</option><option value="closed">Encerrada</option></select></label><label>Motivo<select aria-label="Motivo" [ngModel]="reason()" (ngModelChange)="reason.set($event)"><option value="">Todos</option>@for(r of reasons;track r){<option>{{r}}</option>}</select></label><button class="text-link clear-filters" (click)="machine.set('');status.set('');reason.set('')">Limpar filtros</button></div>
<div class="table-scroll"><table class="responsive-table"><thead><tr><th>Parada / máquina</th><th>Motivo / tipo</th><th>Início</th><th>Fim</th><th>Duração</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
@for(d of filtered();track d.id){<tr><td data-label="Parada"><strong>{{d.id}}</strong><a class="record-link" [routerLink]="['/maquinas',d.machineId]">{{machineName(d.machineId)}}</a>@if(d.orderId){<small><a class="record-link" [routerLink]="['/ordens',d.orderId]">{{d.orderId}}</a></small>}</td><td data-label="Motivo"><strong>{{d.reason}}</strong><small>{{d.kind}} · {{d.description}}</small></td><td data-label="Início">{{d.startedAt|date:'dd/MM/yy HH:mm:ss'}}</td><td data-label="Fim">{{d.endedAt?(d.endedAt|date:'dd/MM/yy HH:mm:ss'):'—'}}</td><td data-label="Duração"><strong>{{elapsed(d)}}</strong></td><td data-label="Situação"><span class="badge" [class.warning]="!d.endedAt" [class.positive]="d.endedAt">{{d.endedAt?'Encerrada':'Aberta'}}</span></td><td data-label="Ações" class="actions-cell">@if(!d.endedAt&&store.canLog()){<button class="secondary" (click)="end(d.id)">Encerrar parada</button>}@else{—}</td></tr>}@empty{<tr><td colspan="7" class="empty">Nenhuma parada encontrada.</td></tr>}
</tbody></table></div><div class="table-footer">{{filtered().length}} registros</div></article>
<p class="info-note"><lucide-icon name="circle-alert" [size]="17"/> Tempos registrados manualmente, não por sensores. O encerramento não altera o estado físico da máquina. As durações são somadas por equipamento; não representam tempo total da fábrica.</p>
`})
export class StopsComponent {
 readonly store=inject(DataService);private route=inject(ActivatedRoute);private destroy=inject(DestroyRef);
 data=this.store.data; reasons=STOP_REASONS;now=signal(Date.now());machine=signal(this.route.snapshot.queryParamMap.get('maquina')??'');status=signal('');reason=signal('');
 showForm=signal(false);notice=signal('');error=signal('');
 draft:NewDowntime={machineId:this.machine(),reason:'Falha mecânica',kind:'Não planejada',description:''};
 constructor(){const timer=setInterval(()=>this.now.set(Date.now()),1000);this.destroy.onDestroy(()=>clearInterval(timer));}
 matching=computed(()=>this.data().downtimes.filter(d=>(!this.machine()||d.machineId===this.machine())&&(!this.reason()||d.reason===this.reason())));
 filtered=computed(()=>this.matching().filter(d=>!this.status()||(this.status()==='open'?!d.endedAt:!!d.endedAt)).slice().sort((a,b)=>Number(!!a.endedAt)-Number(!!b.endedAt)||b.startedAt.localeCompare(a.startedAt)));
 openCount=computed(()=>this.matching().filter(d=>!d.endedAt).length);closedCount=computed(()=>this.matching().filter(d=>d.endedAt).length);
 totalClosed=computed(()=>this.matching().filter(d=>d.endedAt).reduce((s,d)=>s+downtimeSeconds(d),0));
 totalOpen=computed(()=>this.matching().filter(d=>!d.endedAt).reduce((s,d)=>s+downtimeSeconds(d,this.now()),0));
 duration=durationLabel;elapsed(d:Downtime){return durationLabel(downtimeSeconds(d,this.now()));}
 machineName(id:string){return this.data().machines.find(m=>m.id===id)?.name??id;}
 async start(){if(this.store.busy())return;this.notice.set('');const e=await this.store.startStop(this.draft);this.error.set(e??'');if(!e){this.notice.set('Parada registrada. Se houver ordem ativa, ela foi pausada.');this.showForm.set(false);this.draft={...this.draft,description:''};this.now.set(Date.now());}}
 async end(id:string){if(this.store.busy())return;if(!confirm('Encerrar esta parada? A ordem permanecerá pausada até retomada manual.'))return;this.notice.set('');const e=await this.store.endStop(id);this.error.set(e??'');if(!e)this.notice.set('Parada encerrada. Verifique a máquina antes de retomar a ordem.');}
}
