import { Component, computed, inject, signal, afterNextRender, Injector } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ICONS } from './icons';
import { DataService } from './data.service';
import { Collection, RecordData, Machine, Order, Entry, Maintenance, Sector, Product, Operator, CatalogCollection, referenceName, catalogUsage, day, progress, orderDeadline, maintenanceOverdue, machineAvailability, orderMetrics, isOpen, normalizeSearch, csvText, SCRAP_CATEGORIES } from './models';

type Field={key:string;label:string;type:'text'|'number'|'select'|'date'|'textarea';options?:{value:string;label:string}[];min?:number;required?:boolean};
const options=(items:string[])=>items.map(value=>({value,label:value}));
const meta={
 machines:{title:'Máquinas',description:'Gerencie os equipamentos e seus estados operacionais.',singular:'máquina',action:'Nova máquina',headers:['Equipamento','Setor','Capacidade / h','Status','Disponibilidade'],statuses:['Operando','Parada','Manutenção']},
 orders:{title:'Ordens de produção',description:'Acompanhe as quantidades, os prazos e o andamento das ordens.',singular:'ordem',action:'Nova ordem',headers:['Ordem / produto','Máquina','Progresso','Prazo','Prioridade','Status'],statuses:['Planejada','Em produção','Pausada','Concluída','Cancelada']},
 entries:{title:'Apontamentos',description:'Registre as peças aprovadas e os refugos por ordem de produção.',singular:'apontamento',action:'Novo apontamento',headers:['Apontamento / ordem','Data','Turno / operador','Aprovadas','Refugos','Classificação / motivo'],statuses:[]},
 maintenance:{title:'Manutenção',description:'Planeje intervenções preventivas e acompanhe as corretivas.',singular:'manutenção',action:'Nova manutenção',headers:['Equipamento / serviço','Tipo','Data','Responsável','Status'],statuses:['Agendada','Em execução','Concluída']},
 sectors:{title:'Setores',description:'Organize os setores industriais e seus equipamentos.',singular:'setor',action:'Novo setor',headers:['Setor','Descrição','Máquinas','Operadores','Status'],statuses:['Ativo','Inativo']},
 products:{title:'Produtos',description:'Cadastre os itens produzidos e seus códigos internos.',singular:'produto',action:'Novo produto',headers:['Produto','Código','Descrição','Ordens','Status'],statuses:['Ativo','Inativo']},
 operators:{title:'Operadores',description:'Gerencie a equipe e os vínculos com os setores.',singular:'operador',action:'Novo operador',headers:['Operador','Matrícula','Setor principal','Apontamentos','Status'],statuses:['Ativo','Inativo']}
};
@Component({imports:[FormsModule,DecimalPipe,RouterLink,ICONS],template:`
<section class="page-heading"><div><p class="eyebrow">{{isCatalog()?'CADASTROS':'GESTÃO OPERACIONAL'}}</p><h1>{{info().title}}</h1><p>{{info().description}}</p></div><div class="heading-actions"><button class="secondary" (click)="exportCsv()" [disabled]="!filtered().length"><lucide-icon name="download" [size]="17"/> Exportar CSV</button>@if(store.canCreate(section())){<button class="primary" (click)="start()"><lucide-icon name="plus" [size]="19"/>{{info().action}}</button>}</div></section>
@if(notice()){<div class="notice" role="status"><lucide-icon name="check-circle-2" [size]="18"/>{{notice()}}<button class="icon-btn" aria-label="Dispensar aviso" (click)="notice.set('')"><lucide-icon name="x" [size]="16"/></button></div>}
@if(info().statuses.length){<div class="summary-grid" [class.catalog-summary]="isCatalog()" [class.order-summary]="section()==='orders'"><button class="summary-card" [class.selected]="filter()===''" (click)="setFilter('')"><span>Total de registros</span><strong>{{rows().length}}</strong></button>@for(status of info().statuses;track status){<button class="summary-card" [class.selected]="filter()===status" (click)="setFilter(status)"><span><i class="status-dot" [class]="tone(status)"></i>{{status}}</span><strong>{{count(status)}}</strong></button>}</div>}
<article class="panel records-panel">
  <div class="records-toolbar"><div class="search"><lucide-icon name="search" [size]="19"/><input aria-label="Buscar registros" placeholder="Buscar registros..." [ngModel]="search()" (ngModelChange)="setSearch($event)"/></div>@if(info().statuses.length){<select aria-label="Filtrar por status" [ngModel]="filter()" (ngModelChange)="setFilter($event)"><option value="">Todos os status</option>@for(s of info().statuses;track s){<option [value]="s">{{s}}</option>}</select>}<div class="result-count">{{filtered().length}} de {{rows().length}} registros</div></div>
  <div class="advanced-filters">
    @if(section()==='machines'){<label>Disponibilidade<select aria-label="Filtrar por disponibilidade" [ngModel]="availableFilter()" (ngModelChange)="availableFilter.set($event);page.set(1)"><option value="">Todas</option>@for(value of ['Disponível','Em uso','Indisponível'];track value){<option [value]="value">{{value}}</option>}</select></label>}
    @if(section()!=='sectors'&&section()!=='products'){<label>{{section()==='machines'||section()==='operators'?'Setor':section()==='entries'?'Ordem de produção':'Máquina'}}<select aria-label="Filtrar por vínculo" [ngModel]="linked()" (ngModelChange)="linked.set($event);page.set(1)"><option value="">Todos</option>@for(item of linkedOptions();track item.value){<option [value]="item.value">{{item.label}}</option>}</select></label>}
    @if(section()==='orders'||section()==='entries'){<label>{{section()==='orders'?'Produto':'Operador'}}<select aria-label="Filtrar por cadastro" [ngModel]="catalogFilter()" (ngModelChange)="catalogFilter.set($event);page.set(1)"><option value="">Todos</option>@for(item of catalogOptions();track item.value){<option [value]="item.value">{{item.label}}</option>}</select></label>}
    @if(section()==='orders'||section()==='maintenance'){<label>Prazo<select aria-label="Filtrar por prazo" [ngModel]="deadlineFilter()" (ngModelChange)="deadlineFilter.set($event);page.set(1)"><option value="">Todos</option><option value="atraso">Atrasados</option>@if(section()==='orders'){<option value="hoje">Vence hoje</option><option value="amanha">Vence amanhã</option>}</select></label>}
    @if(hasDate()){<label>De<input type="date" aria-label="Data inicial" [ngModel]="from()" (ngModelChange)="from.set($event);page.set(1)"/></label><label>Até<input type="date" aria-label="Data final" [ngModel]="to()" (ngModelChange)="to.set($event);page.set(1)"/></label>}
    <label>Ordenar por<select aria-label="Ordenar registros" [ngModel]="sort()" (ngModelChange)="sort.set($event);page.set(1)"><option value="recent">{{store.mode()==='postgres'?'ID decrescente':'ID mais recente'}}</option><option value="old">{{store.mode()==='postgres'?'ID crescente':'ID mais antigo'}}</option>@if(hasDate()){<option value="date">Data crescente</option><option value="date-desc">Data decrescente</option>}@else{<option value="name">Nome A–Z</option>}</select></label>
    @if(hasFilters()){<button class="text-link clear-filters" (click)="clearFilters()"><lucide-icon name="x" [size]="15"/> Limpar filtros</button>}
  </div>
  @if(from()&&to()&&from()>to()){<p class="filter-error" role="alert">A data inicial deve ser anterior ou igual à data final.</p>}
  <div class="table-scroll"><table class="responsive-table"><thead><tr>@for(h of info().headers;track h){<th scope="col">{{h}}</th>}<th scope="col" class="actions-cell">Ações</th></tr></thead>
    <tbody>@for(r of visibleRows();track r.id){<tr>
      @switch(section()){
       @case('machines'){<td data-label="Equipamento"><div class="main-cell"><span class="row-icon"><lucide-icon name="factory" [size]="19"/></span><span><a class="record-link" [routerLink]="['/maquinas',r.id]">{{machine(r).name}}</a><small>{{r.id}}</small></span></div></td><td data-label="Setor">{{sectorName(machine(r).sectorId)}}</td><td data-label="Capacidade / h">{{machine(r).capacity | number:'1.0-0'}} peças</td><td data-label="Status"><span class="badge" [class]="tone(machine(r).status)">{{machine(r).status}}</span></td><td data-label="Disponibilidade"><span class="badge" [class]="tone(availability(r.id))">{{availability(r.id)}}</span></td>}
       @case('orders'){<td data-label="Ordem / produto"><a class="record-link" [routerLink]="['/ordens',r.id]">{{productName(order(r).productId)}}</a><small>{{r.id}}</small></td><td data-label="Máquina">{{machineName(order(r).machineId)}}</td><td data-label="Progresso"><div class="table-progress"><span>{{orderProgress(order(r)) | number:'1.0-0'}}% <small>{{order(r).target | number:'1.0-0'}} meta</small></span><div class="progress"><i [style.width.%]="clamp(orderProgress(order(r)))"></i></div></div></td><td data-label="Prazo">{{formatDate(order(r).due)}} @if(deadline(order(r))==='Atrasada'){<small class="late-text">Atrasada</small>}@else if(deadline(order(r))==='Vence hoje'||deadline(order(r))==='Vence amanhã'){<small class="warning-text">{{deadline(order(r))}}</small>}</td><td data-label="Prioridade"><span class="badge" [class]="tone(order(r).priority)">{{order(r).priority}}</span></td><td data-label="Status"><span class="badge" [class]="tone(order(r).status)">{{order(r).status}}</span></td>}
       @case('entries'){<td data-label="Apontamento / ordem"><strong>{{r.id}}</strong><small><a class="record-link" [routerLink]="['/ordens',entry(r).orderId]">{{entry(r).orderId}}</a> · {{orderName(entry(r).orderId)}}</small></td><td data-label="Data">{{formatDate(entry(r).date)}}</td><td data-label="Turno / operador">{{entry(r).shift}}<small>{{operatorName(entry(r).operatorId)}}</small></td><td data-label="Aprovadas" class="good-text">{{entry(r).good | number:'1.0-0'}}</td><td data-label="Refugos">{{entry(r).scrap | number:'1.0-0'}}</td><td data-label="Classificação / motivo">{{entry(r).scrapCategory || '—'}}<small>{{entry(r).reason}}</small></td>}
       @case('maintenance'){<td data-label="Equipamento / serviço"><a class="record-link" [routerLink]="['/maquinas',maintenance(r).machineId]">{{machineName(maintenance(r).machineId)}}</a><small>{{r.id}} · {{maintenance(r).description}}</small></td><td data-label="Tipo">{{maintenance(r).type}}</td><td data-label="Data">{{formatDate(maintenance(r).date)}} @if(overdueMaintenance(maintenance(r))){<small class="late-text">Atrasada</small>}</td><td data-label="Responsável">{{maintenance(r).responsible}}</td><td data-label="Status"><span class="badge" [class]="tone(maintenance(r).status)">{{maintenance(r).status}}</span></td>}
       @case('sectors'){<td data-label="Setor"><div class="main-cell"><span class="row-icon"><lucide-icon name="layers" [size]="19"/></span><span><strong>{{sector(r).name}}</strong><small>{{r.id}}</small></span></div></td><td data-label="Descrição">{{sector(r).description||'—'}}</td><td data-label="Máquinas"><a class="record-link" routerLink="/maquinas" [queryParams]="{vinculo:r.id}">{{machineCount(r.id)}}</a></td><td data-label="Operadores"><a class="record-link" routerLink="/operadores" [queryParams]="{vinculo:r.id}">{{operatorCount(r.id)}}</a></td><td data-label="Status"><span class="badge" [class]="tone(sector(r).status)">{{sector(r).status}}</span></td>}
       @case('products'){<td data-label="Produto"><div class="main-cell"><span class="row-icon"><lucide-icon name="package" [size]="19"/></span><span><strong>{{product(r).name}}</strong><small>{{r.id}}</small></span></div></td><td data-label="Código">{{product(r).code}}</td><td data-label="Descrição">{{product(r).description||'—'}}</td><td data-label="Ordens"><a class="record-link" routerLink="/ordens" [queryParams]="{cadastro:r.id}">{{usage('products',r.id)}}</a></td><td data-label="Status"><span class="badge" [class]="tone(product(r).status)">{{product(r).status}}</span></td>}
       @case('operators'){<td data-label="Operador"><div class="main-cell"><span class="row-icon"><lucide-icon name="users" [size]="19"/></span><span><strong>{{operator(r).name}}</strong><small>{{r.id}}</small></span></div></td><td data-label="Matrícula">{{operator(r).registration}}</td><td data-label="Setor principal">{{sectorName(operator(r).sectorId)}}</td><td data-label="Apontamentos"><a class="record-link" routerLink="/apontamentos" [queryParams]="{cadastro:r.id}">{{usage('operators',r.id)}}</a></td><td data-label="Status"><span class="badge" [class]="tone(operator(r).status)">{{operator(r).status}}</span></td>}
      }
      <td data-label="Ações" class="actions-cell">@if(section()==='machines'||section()==='orders'){<a class="icon-btn" [routerLink]="[section()==='machines'?'/maquinas':'/ordens',r.id]" [attr.aria-label]="'Ver detalhes de '+r.id" title="Ver detalhes"><lucide-icon name="eye" [size]="17"/></a>}@if(store.canManage()){<button class="icon-btn" [attr.aria-label]="'Editar '+r.id" [disabled]="locked(r)" [title]="locked(r)?'Registro bloqueado pelo estado da ordem':'Editar'" (click)="start(r)"><lucide-icon name="pencil" [size]="17"/></button><button class="icon-btn delete" [attr.aria-label]="'Excluir '+r.id" [disabled]="locked(r)||(section()==='orders'&&order(r).status!=='Planejada')" title="Excluir" (click)="remove(r)"><lucide-icon name="trash-2" [size]="17"/></button>}@else if(section()!=='machines'&&section()!=='orders'){—}</td>
    </tr>}@empty{<tr><td [attr.colspan]="info().headers.length+1" class="empty">Nenhum registro encontrado.</td></tr>}</tbody>
  </table></div>
  <div class="table-footer pagination"><span>{{filtered().length ? (currentPage()-1)*pageSize()+1 : 0}}–{{endRow()}} de {{filtered().length}}</span><div class="pagination-controls"><label>Por página <select aria-label="Registros por página" [ngModel]="pageSize()" (ngModelChange)="pageSize.set(+$event);page.set(1)"><option [ngValue]="10">10</option><option [ngValue]="20">20</option><option [ngValue]="50">50</option></select></label><button class="icon-btn" aria-label="Página anterior" [disabled]="currentPage()===1" (click)="page.set(currentPage()-1)"><lucide-icon name="chevron-left" [size]="21"/></button><span>Página {{currentPage()}} de {{pageCount()}}</span><button class="icon-btn" aria-label="Próxima página" [disabled]="currentPage()===pageCount()" (click)="page.set(currentPage()+1)"><lucide-icon name="chevron-right" [size]="21"/></button></div></div>
</article>
@if(modal()&&(editing()?store.canManage():store.canCreate(section()))){<div class="dialog-backdrop" (click)="close()"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" (click)="$event.stopPropagation()" (keydown.escape)="close()" (keydown.tab)="trapFocus($event)"><div class="dialog-header"><div><h2 id="dialog-title">{{editing()?'Editar '+info().singular:info().action}}</h2><p>{{editing()?'Atualize as informações do registro.':'Preencha os campos para adicionar um registro.'}}</p></div><button class="icon-btn" aria-label="Fechar formulário" (click)="close()"><lucide-icon name="x" [size]="23"/></button></div>
<form (ngSubmit)="save()" #f="ngForm">
 @if(section()==='orders'){<div class="form-context"><lucide-icon name="circle-alert" [size]="17"/> {{editing()?'A situação é alterada na tela de detalhes da ordem.':'A ordem será criada como planejada. Inicie a produção nos detalhes.'}}</div>}
 @if(section()==='entries'){<div class="form-context"><lucide-icon name="circle-alert" [size]="17"/> Apenas ordens em produção recebem apontamentos. Refugos exigem classificação e motivo. No 3º turno (22h–06h), informe a data em que o turno começou. @if(entryRemaining()!==null){<strong>Saldo de aprovadas: {{entryRemaining()|number}}</strong>}</div>}
 <div class="form-grid">@for(field of fields();track field.key){<label [class.span-two]="field.type==='textarea'">{{field.label}} @if(field.required!==false){<span class="required">*</span>}
 @switch(field.type){@case('select'){<select [name]="field.key" [(ngModel)]="draft[field.key]" [required]="field.required!==false"><option value="">{{field.required===false?'Não definido':'Selecione'}}</option>@for(o of field.options;track o.value){<option [value]="o.value">{{o.label}}</option>}</select>}
 @case('textarea'){<textarea rows="3" [name]="field.key" [(ngModel)]="draft[field.key]" [required]="field.required!==false"></textarea>}
 @default{<input [type]="field.type" [name]="field.key" [(ngModel)]="draft[field.key]" [required]="field.required!==false" [attr.min]="field.min ?? null" [attr.step]="field.type==='number'?1:null"/>}}
 @if(field.type==='select'&&field.required!==false&&!field.options?.length){<small class="field-hint">Nenhum cadastro disponível. Cadastre ou ative um registro antes de continuar.</small>}</label>}</div>@if(error()){<p class="form-error" role="alert">{{error()}}</p>}<div class="dialog-footer"><button type="button" class="secondary" (click)="close()">Cancelar</button><button class="primary" type="submit" [disabled]="f.invalid||store.busy()">Salvar registro</button></div></form></section></div>}
@if(error()&&!modal()){<div class="error-toast" role="alert">{{error()}} <button class="icon-btn" aria-label="Fechar aviso" (click)="error.set('')"><lucide-icon name="x" [size]="16"/></button></div>}
`})
export class RecordsComponent {
 readonly store=inject(DataService);
 private route=inject(ActivatedRoute);
 private router=inject(Router);
 private injector=inject(Injector);
 private routeData=toSignal(this.route.data,{initialValue:this.route.snapshot.data});
 section=computed(()=>this.routeData()['section'] as Collection);
 info=computed(()=>meta[this.section()]);
 data=this.store.data;
 rows=computed(()=>this.data()[this.section()] as RecordData[]);
 search=signal('');filter=signal('');notice=signal('');error=signal('');modal=signal(false);editing=signal(false);
 draft:Record<string,any>={};
 availableFilter=signal('');catalogFilter=signal('');original=signal<RecordData|undefined>(undefined);
 isCatalog=computed(()=>['products','sectors','operators'].includes(this.section()));
 hasDate=computed(()=>['orders','entries','maintenance'].includes(this.section()));
 linked=signal('');deadlineFilter=signal('');from=signal('');to=signal('');sort=signal('recent');page=signal(1);pageSize=signal(10);
 deadline=orderDeadline;overdueMaintenance=maintenanceOverdue;
 private returnFocus:HTMLElement|null=null;
 constructor(){
   const query=this.route.snapshot.queryParamMap;
   const status=query.get('status')??'';
   if(this.info().statuses.some(s=>s===status))this.filter.set(status);
   this.linked.set(query.get('vinculo')??'');
   this.catalogFilter.set(query.get('cadastro')??'');
   this.availableFilter.set(query.get('disponibilidade')??'');
   this.deadlineFilter.set(query.get('prazo')??'');
   const nova=query.get('nova');
   if(nova&&(this.section()==='entries'||this.section()==='maintenance')){
     const key=this.section()==='entries'?'orderId':'machineId';
     this.start(undefined,{[key]:nova});
     // Consume the one-time action, so a reload will not reopen the form.
     void this.router.navigate([],{relativeTo:this.route,queryParams:{nova:null},queryParamsHandling:'merge',replaceUrl:true});
   }
 }
 linkedOptions=computed(()=>{
   if(this.section()==='machines'||this.section()==='operators')return this.data().sectors.map(s=>({value:s.id,label:s.name}));
   if(this.section()==='entries')return this.data().orders.map(o=>({value:o.id,label:o.id+' · '+this.productName(o.productId)}));
   return this.data().machines.map(m=>({value:m.id,label:m.name}));
 });
 catalogOptions=computed(()=>this.section()==='orders'?this.data().products.map(p=>({value:p.id,label:p.code+' · '+p.name})):this.data().operators.map(o=>({value:o.id,label:o.registration+' · '+o.name})));
 hasFilters=computed(()=>!!(this.search()||this.filter()||this.linked()||this.catalogFilter()||this.availableFilter()||this.deadlineFilter()||this.from()||this.to()||this.sort()!=='recent'));
 setSearch(s:string){this.search.set(s);this.page.set(1);}
 setFilter(s:string){this.filter.set(s);this.page.set(1);}
 clearFilters(){this.search.set('');this.filter.set('');this.linked.set('');this.catalogFilter.set('');this.availableFilter.set('');this.deadlineFilter.set('');this.from.set('');this.to.set('');this.sort.set('recent');this.page.set(1);void this.router.navigate([],{relativeTo:this.route,queryParams:{status:null,vinculo:null,cadastro:null,disponibilidade:null,prazo:null},queryParamsHandling:'merge',replaceUrl:true});}
 recordDate(r:RecordData){return 'due' in r?r.due:'date' in r?r.date:'';}
 filtered=computed(()=>{
  const rows=this.rows().filter(r=>{
   const extended=JSON.stringify(r)+' '+('machineId' in r?this.machineName(r.machineId):'')+' '+('orderId' in r?this.orderName(r.orderId):'')+' '+('sectorId' in r?this.sectorName(r.sectorId):'')+' '+('productId' in r?this.productName(r.productId)+' '+(this.data().products.find(p=>p.id===r.productId)?.code??''):'')+' '+('operatorId' in r?this.operatorName(r.operatorId)+' '+(this.data().operators.find(o=>o.id===r.operatorId)?.registration??''):'');
   if(!normalizeSearch(extended).includes(normalizeSearch(this.search())))return false;
   if(this.filter()&&(!('status' in r)||r.status!==this.filter()))return false;
   const link='sectorId' in r?r.sectorId:'orderId' in r?r.orderId:'machineId' in r?r.machineId:'';
   if(this.linked()&&link!==this.linked())return false;
   if(this.section()==='machines'&&this.availableFilter()&&this.availability(r.id)!==this.availableFilter())return false;
   const catalog='productId' in r?r.productId:'operatorId' in r?r.operatorId:'';
   if(this.catalogFilter()&&catalog!==this.catalogFilter())return false;
   const d=this.recordDate(r);
   if(this.from()&&d<this.from()||this.to()&&d>this.to())return false;
   if(this.deadlineFilter()){
     const type=this.deadlineFilter();
     if('due' in r){const val=orderDeadline(r);if(type==='atraso'&&val!=='Atrasada'||type==='hoje'&&val!=='Vence hoje'||type==='amanha'&&val!=='Vence amanhã')return false;}
     else if('type' in r&&type==='atraso'&&!maintenanceOverdue(r))return false;
   }
   return true;
  });
  const id=(r:RecordData)=>Number(r.id.split('-')[1]);
  const compareId=(a:RecordData,b:RecordData)=>this.store.mode()==='postgres'?a.id.localeCompare(b.id):id(a)-id(b);
  return rows.sort((a,b)=>this.sort()==='old'?compareId(a,b):this.sort()==='name'?('name' in a?a.name:'').localeCompare('name' in b?b.name:'','pt-BR'):this.sort()==='date'?this.recordDate(a).localeCompare(this.recordDate(b)):this.sort()==='date-desc'?this.recordDate(b).localeCompare(this.recordDate(a)):compareId(b,a));
 });
 pageCount=computed(()=>Math.max(1,Math.ceil(this.filtered().length/this.pageSize())));
 currentPage=computed(()=>Math.min(this.page(),this.pageCount()));
 endRow=computed(()=>Math.min(this.currentPage()*this.pageSize(),this.filtered().length));
 visibleRows=computed(()=>this.filtered().slice((this.currentPage()-1)*this.pageSize(),this.endRow()));
 exportCsv(){
   const rows=this.filtered();let headers:string[];let values:(string|number)[][];
   switch(this.section()){
     case 'machines':headers=['ID','Equipamento','Setor','Capacidade/h','Status','Disponibilidade'];values=rows.map(r=>{const m=this.machine(r);return [m.id,m.name,this.sectorName(m.sectorId),m.capacity,m.status,this.availability(m.id)];});break;
     case 'orders':headers=['ID','Produto','Máquina','Meta','Progresso (%)','Prazo','Prioridade','Status'];values=rows.map(r=>{const o=this.order(r);return [o.id,this.productName(o.productId),this.machineName(o.machineId),o.target,Math.round(this.orderProgress(o)*100)/100,o.due,o.priority,o.status];});break;
     case 'entries':headers=['ID','Ordem','Produto','Data','Turno','Operador','Aprovadas','Refugos','Classificação','Motivo'];values=rows.map(r=>{const e=this.entry(r);return [e.id,e.orderId,this.orderName(e.orderId),e.date,e.shift,this.operatorName(e.operatorId),e.good,e.scrap,e.scrapCategory??'',e.reason];});break;
     case 'maintenance':headers=['ID','Máquina','Tipo','Data','Responsável','Descrição','Status'];values=rows.map(r=>{const m=this.maintenance(r);return [m.id,this.machineName(m.machineId),m.type,m.date,m.responsible,m.description,m.status];});break;
     case 'sectors':headers=['ID','Setor','Descrição','Máquinas','Operadores','Status'];values=rows.map(r=>{const x=this.sector(r);return [x.id,x.name,x.description,this.machineCount(x.id),this.operatorCount(x.id),x.status];});break;
     case 'products':headers=['ID','Código','Produto','Descrição','Ordens','Status'];values=rows.map(r=>{const x=this.product(r);return [x.id,x.code,x.name,x.description,this.usage('products',x.id),x.status];});break;
     case 'operators':headers=['ID','Matrícula','Operador','Setor','Apontamentos','Status'];values=rows.map(r=>{const x=this.operator(r);return [x.id,x.registration,x.name,this.sectorName(x.sectorId),this.usage('operators',x.id),x.status];});break;
   }
   const url=URL.createObjectURL(new Blob([csvText(headers,values)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=this.section()+'-'+day()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 count(s:string){return this.rows().filter(r=>'status' in r&&r.status===s).length;}
 machine(r:RecordData){return r as Machine;} order(r:RecordData){return r as Order;} entry(r:RecordData){return r as Entry;} maintenance(r:RecordData){return r as Maintenance;}
 sector(r:RecordData){return r as Sector;} product(r:RecordData){return r as Product;} operator(r:RecordData){return r as Operator;}
 sectorName(id:string){return referenceName(this.data(),'sectors',id);}
 productName(id:string){return referenceName(this.data(),'products',id);}
 operatorName(id:string){return referenceName(this.data(),'operators',id);}
 machineCount(id:string){return this.data().machines.filter(m=>m.sectorId===id).length;}
 operatorCount(id:string){return this.data().operators.filter(o=>o.sectorId===id).length;}
 usage(c:CatalogCollection,id:string){return catalogUsage(this.data(),c,id);}
 machineName(id:string){return this.data().machines.find(m=>m.id===id)?.name??id;} orderName(id:string){const order=this.data().orders.find(o=>o.id===id);return order?this.productName(order.productId):id;}
 formatDate(date:string){return date.split('-').reverse().join('/');}
 orderProgress(o:Order){return progress(o,this.data().entries);}
 clamp(n:number){return Math.max(0,Math.min(100,n));}
 tone(s:string){return ['Operando','Concluída','Ativo','Disponível'].includes(s)?'positive':['Manutenção','Em execução','Alta','Pausada'].includes(s)?'warning':['Parada','Urgente','Inativo','Indisponível'].includes(s)?'negative':['Em produção','Em uso'].includes(s)?'active-tone':'neutral';}
 fields=computed<Field[]>(()=>{
  const machines=this.data().machines.map(m=>({value:m.id,label:m.id+' · '+m.name}));
  const previous=this.original();
  const previousOrder=previous&&'orderId' in previous?previous.orderId:null;
  const orders=this.data().orders.filter(o=>previousOrder?o.id===previousOrder:o.status==='Em produção'&&machineAvailability(this.data(),o.machineId,o.id)==='Disponível').map(o=>({value:o.id,label:o.id+' · '+this.productName(o.productId)}));
  const oldSector=previous&&'sectorId' in previous?previous.sectorId:'';
  const oldProduct=previous&&'productId' in previous?previous.productId:'';
  const oldOperator=previous&&'operatorId' in previous?previous.operatorId:'';
  const sectors=this.data().sectors.filter(x=>x.status==='Ativo'||x.id===oldSector).map(x=>({value:x.id,label:x.name+(x.status==='Inativo'?' (inativo)':'')}));
  const products=this.data().products.filter(x=>x.status==='Ativo'||x.id===oldProduct).map(x=>({value:x.id,label:x.code+' · '+x.name+(x.status==='Inativo'?' (inativo)':'')}));
  const operators=this.data().operators.filter(x=>x.status==='Ativo'||x.id===oldOperator).map(x=>({value:x.id,label:x.registration+' · '+x.name+(x.status==='Inativo'?' (inativo)':'')}));
  switch(this.section()){
   case 'machines':return [{key:'name',label:'Nome do equipamento',type:'text'},{key:'sectorId',label:'Setor',type:'select',options:sectors},{key:'capacity',label:'Capacidade (peças/hora)',type:'number',min:1},{key:'status',label:'Status',type:'select',options:options(meta.machines.statuses)}];
   case 'orders':{
     const locked=previous&&'productId' in previous&&(previous.status!=='Planejada'||this.data().entries.some(e=>e.orderId===previous.id));
     return [{key:'productId',label:'Produto',type:'select',options:locked?products.filter(p=>p.value===(previous as Order).productId):products},{key:'machineId',label:'Máquina',type:'select',options:locked?machines.filter(m=>m.value===(previous as Order).machineId):machines},{key:'target',label:'Quantidade planejada',type:'number',min:1},{key:'due',label:'Prazo de entrega',type:'date'},{key:'priority',label:'Prioridade',type:'select',options:options(['Normal','Alta','Urgente'])}];
   }
   case 'entries':return [{key:'orderId',label:'Ordem de produção',type:'select',options:orders},{key:'date',label:'Data',type:'date'},{key:'shift',label:'Turno',type:'select',options:options(['1º turno','2º turno','3º turno'])},{key:'operatorId',label:'Operador',type:'select',options:operators},{key:'good',label:'Peças aprovadas',type:'number',min:0},{key:'scrap',label:'Peças rejeitadas',type:'number',min:0},{key:'scrapCategory',label:'Classificação do refugo',type:'select',required:false,options:options([...SCRAP_CATEGORIES,...(previous&&'scrapCategory' in previous&&previous.scrapCategory==='Não classificado'?['Não classificado']:[])])},{key:'reason',label:'Motivo do refugo',type:'textarea',required:false}];
   case 'maintenance':return [{key:'machineId',label:'Máquina',type:'select',options:machines},{key:'type',label:'Tipo',type:'select',options:options(['Preventiva','Corretiva'])},{key:'date',label:'Data',type:'date'},{key:'responsible',label:'Responsável',type:'text'},{key:'status',label:'Status',type:'select',options:options(meta.maintenance.statuses)},{key:'description',label:'Descrição do serviço',type:'textarea'}];
   case 'sectors':return [{key:'name',label:'Nome do setor',type:'text'},{key:'status',label:'Status',type:'select',options:options(meta.sectors.statuses)},{key:'description',label:'Descrição',type:'textarea',required:false}];
   case 'products':return [{key:'code',label:'Código do produto',type:'text'},{key:'name',label:'Nome do produto',type:'text'},{key:'status',label:'Status',type:'select',options:options(meta.products.statuses)},{key:'description',label:'Descrição',type:'textarea',required:false}];
   case 'operators':return [{key:'registration',label:'Matrícula',type:'text'},{key:'name',label:'Nome do operador',type:'text'},{key:'sectorId',label:'Setor principal',type:'select',options:sectors,required:false},{key:'status',label:'Status',type:'select',options:options(meta.operators.statuses)}];
  }
 });
 availability(id:string){return machineAvailability(this.data(),id);}
 locked(r:RecordData){if(this.section()==='orders')return !isOpen(this.order(r).status);if(this.section()==='entries')return this.data().orders.find(o=>o.id===this.entry(r).orderId)?.status!=='Em produção';return false;}
 entryRemaining(){const o=this.data().orders.find(o=>o.id===this.draft['orderId']);const old=this.original();return o?Math.max(0,o.target-orderMetrics(o,this.data().entries).good+(old&&'good' in old?old.good:0)):null;}
 start(record?:RecordData,prefill:Record<string,string>={}){
   if(!(record?this.store.canManage():this.store.canCreate(this.section()))){this.error.set('Seu perfil não permite esta operação.');return;}
   if(record&&this.locked(record)){this.error.set('O registro está bloqueado pelo estado da ordem.');return;}
   this.returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
   this.error.set('');this.notice.set('');this.editing.set(!!record);this.original.set(record);
   const defaults={machines:{name:'',sectorId:'',capacity:1,status:'Operando'},orders:{productId:'',machineId:'',target:1,due:day(),priority:'Normal',status:'Planejada',history:[]},entries:{orderId:'',date:day(),shift:'1º turno',operatorId:'',good:0,scrap:0,scrapCategory:'',reason:''},maintenance:{machineId:'',type:'Preventiva',date:day(),responsible:'',description:'',status:'Agendada'},sectors:{name:'',description:'',status:'Ativo'},products:{code:'',name:'',description:'',status:'Ativo'},operators:{registration:'',name:'',sectorId:'',status:'Ativo'}};
   this.draft=record?{...record}:{id:this.store.nextId(this.section()),...defaults[this.section()],...prefill};
   if(this.section()==='entries'&&!record&&this.draft['orderId']&&!this.fields().find(f=>f.key==='orderId')?.options?.some(o=>o.value===this.draft['orderId'])){this.draft['orderId']='';}
   this.modal.set(true);
   afterNextRender(()=>document.querySelector<HTMLElement>('.dialog input,.dialog select,.dialog textarea')?.focus(),{injector:this.injector});
 }
 close(){if(this.store.busy())return;this.modal.set(false);this.error.set('');const previous=this.returnFocus;this.returnFocus=null;if(previous?.isConnected)previous.focus();}
 trapFocus(event:Event){if(!(event instanceof KeyboardEvent))return;if(event.key!=='Tab')return;const els=Array.from(document.querySelectorAll<HTMLElement>('.dialog button:not([disabled]),.dialog input,.dialog select,.dialog textarea'));const first=els[0],last=els[els.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}
 async save(){
   if(this.store.busy())return;
   const d={...this.draft};
   for(const f of this.fields()){
    if(typeof d[f.key]==='string')d[f.key]=d[f.key].trim();
    if(f.required!==false&&(d[f.key]===''||d[f.key]===null||d[f.key]===undefined)){this.error.set('Preencha '+f.label+'.');return;}
    if(f.type==='number')d[f.key]=Number(d[f.key]);
    if(f.type==='number'&&(!Number.isSafeInteger(d[f.key])||d[f.key]<(f.min??0))){this.error.set('Informe um número inteiro válido em '+f.label+'.');return;}
    if(f.type==='select'&&(d[f.key]||f.required!==false)&&!f.options?.some(o=>o.value===d[f.key])){this.error.set('Selecione uma opção válida em '+f.label+'.');return;}
   }
   if(this.section()==='entries'){
    if(d.good+d.scrap<=0){this.error.set('Informe pelo menos uma peça produzida.');return;}
    if(d.scrap===0){d.scrapCategory='';d.reason='';}
    if(d.scrap>0&&!d.reason){this.error.set('Informe o motivo do refugo.');return;}
    if(d.date>day()){this.error.set('A data do apontamento não pode ser futura.');return;}
   }
   const problem=await this.store.save(this.section(),d as RecordData,this.editing());if(problem){this.error.set(problem);return;}this.close();this.page.set(1);this.notice.set('Registro salvo com sucesso.');
 }
 async remove(r:RecordData){
   if(this.store.busy())return;
   this.error.set('');this.notice.set('');
   if(!confirm('Excluir o registro '+r.id+'?'))return;
   const err=await this.store.remove(this.section(),r.id);
   if(err)this.error.set(err);else {this.page.set(this.currentPage());this.notice.set('Registro excluído com sucesso.');}
 }
}
