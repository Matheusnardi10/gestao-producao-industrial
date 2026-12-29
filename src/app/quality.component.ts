import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DataService } from './data.service';
import { day, qualityBreakdown, totals } from './models';
import { ICONS } from './icons';
@Component({imports:[FormsModule,DecimalPipe,RouterLink,ICONS],template:`
<section class="page-heading"><div><p class="eyebrow">GESTÃO OPERACIONAL</p><h1>Qualidade</h1><p>Analise as perdas por classificação de refugo e identifique prioridades.</p></div><a class="primary" routerLink="/apontamentos"><lucide-icon name="list-checks" [size]="18"/> Ver apontamentos</a></section>
<div class="panel quality-filters"><div class="advanced-filters"><label>Período<select aria-label="Período" [ngModel]="period()" (ngModelChange)="period.set($event)"><option value="7">Últimos 7 dias</option><option value="1">Hoje</option><option value="30">Últimos 30 dias</option><option value="all">Todo o histórico</option></select></label><label>Máquina<select aria-label="Máquina" [ngModel]="machine()" (ngModelChange)="machine.set($event)"><option value="">Todas</option>@for(m of data().machines;track m.id){<option [value]="m.id">{{m.name}}</option>}</select></label><label>Produto<select aria-label="Produto" [ngModel]="product()" (ngModelChange)="product.set($event)"><option value="">Todos</option>@for(p of data().products;track p.id){<option [value]="p.id">{{p.name}}</option>}</select></label><button class="text-link clear-filters" (click)="period.set('7');machine.set('');product.set('')">Limpar filtros</button></div></div>
<div class="kpi-grid">
<article class="kpi"><div class="kpi-top"><span>Produzidas</span><span class="tile blue"><lucide-icon name="boxes" [size]="19"/></span></div><strong>{{summary().produced|number}}</strong><small>Peças apontadas</small></article>
<article class="kpi"><div class="kpi-top"><span>Aprovadas</span><span class="tile green"><lucide-icon name="package-check" [size]="19"/></span></div><strong>{{summary().good|number}}</strong><small>Peças conformes</small></article>
<article class="kpi"><div class="kpi-top"><span>Refugos</span><span class="tile amber"><lucide-icon name="circle-alert" [size]="19"/></span></div><strong>{{summary().scrap|number}}</strong><small>{{summary().produced?(summary().scrap/summary().produced*100|number:'1.1-1')+'% da produção':'Sem produção'}}</small></article>
<article class="kpi"><div class="kpi-top"><span>Taxa de qualidade</span><span class="tile teal"><lucide-icon name="activity" [size]="19"/></span></div><strong>{{summary().quality===null?'—':(summary().quality|number:'1.1-1')+'%'}}</strong><small>Aprovadas / produzidas</small></article>
</div>
<div class="detail-columns">
<article class="panel"><div class="panel-header"><div><h2>Distribuição dos refugos</h2><p>Participação de cada classificação no total de peças rejeitadas</p></div></div>
@for(r of breakdown();track r.category){<div class="pareto-row"><div><strong>{{r.category}}</strong><span>{{r.count|number}} · {{r.share|number:'1.1-1'}}%</span></div><div class="progress large"><i [style.width.%]="r.share"></i></div></div>}@empty{<p class="empty">Nenhum refugo no período selecionado.</p>}</article>
<article class="panel"><div class="panel-header"><div><h2>Qualidade da produção</h2><p>Proporção entre peças aprovadas e rejeitadas</p></div></div><div class="quality-donut" [style.background]="donut()"><div><strong>{{summary().quality===null?'—':(summary().quality|number:'1.1-1')+'%'}}</strong><small>Qualidade</small></div></div><div class="quality-legend"><span><i class="quality-good"></i>Aprovadas <b>{{summary().good|number}}</b></span><span><i class="quality-bad"></i>Refugos <b>{{summary().scrap|number}}</b></span></div></article>
</div>
<article class="panel records-panel"><div class="panel-header quality-table-heading"><div><h2>Análise de Pareto</h2><p>Classificações ordenadas por quantidade e percentual acumulado.</p></div></div><div class="table-scroll"><table class="responsive-table"><thead><tr><th>Classificação</th><th>Peças rejeitadas</th><th>Participação</th><th>Acumulado</th></tr></thead><tbody>@for(r of breakdown();track r.category){<tr><td data-label="Classificação"><strong>{{r.category}}</strong></td><td data-label="Peças rejeitadas">{{r.count|number}}</td><td data-label="Participação">{{r.share|number:'1.1-1'}}%</td><td data-label="Acumulado">{{r.cumulative|number:'1.1-1'}}%</td></tr>}@empty{<tr><td colspan="4" class="empty">Sem registros de refugo.</td></tr>}</tbody></table></div></article>
<p class="info-note"><lucide-icon name="circle-alert" [size]="17"/> Registros antigos com motivo não reconhecido são exibidos como "Não classificado". A qualidade é calculada sobre os apontamentos, não é o OEE completo.</p>
`})
export class QualityComponent{
 private store=inject(DataService);data=this.store.data;period=signal('7');machine=signal('');product=signal('');
 entries=computed(()=>this.data().entries.filter(e=>{const o=this.data().orders.find(o=>o.id===e.orderId);return (this.period()==='all'||(e.date>=day(1-Number(this.period()))&&e.date<=day()))&&(!this.machine()||o?.machineId===this.machine())&&(!this.product()||o?.productId===this.product());}));
 summary=computed(()=>totals(this.entries()));breakdown=computed(()=>qualityBreakdown(this.entries()));
 donut=computed(()=>this.summary().quality===null?'#e8edf5':'conic-gradient(#159870 '+this.summary().quality+'%, #e8a13a 0)');
}
