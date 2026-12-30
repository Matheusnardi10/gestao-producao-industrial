import { Component,computed,signal,inject,DestroyRef } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient,HttpErrorResponse,HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom,timeout } from 'rxjs';
import { ICONS } from './icons';
import { AuthService } from './auth.service';
import { ROLE_LABELS,Role } from './auth-contract';
import { ACTIONS,RESOURCES,AuditAction,AuditResource,AuditPage,AuditEvent,decodeAuditPage } from './audit-contract';

@Component({imports:[DatePipe,ICONS],template:`
<section class="page-heading"><div><p class="eyebrow">ADMINISTRAÇÃO</p><h1>Auditoria</h1><p>Consulte o histórico de operações registradas no sistema.</p></div>
<button class="secondary" [disabled]="busy()" (click)="load(index())"><lucide-icon name="rotate-ccw" [size]="17"/> Atualizar</button></section>
<div class="audit-overview panel"><span class="tile blue"><lucide-icon name="clipboard-list" [size]="22"/></span><div><small>Eventos encontrados</small><strong>{{data()?.total??'—'}}</strong></div><p>Histórico somente para consulta. São registrados eventos a partir da versão 0.9.4.</p></div>
@if(problem()){<div class="error-toast" role="alert">{{problem()}} <button class="secondary" [disabled]="busy()" (click)="load(index())">Tentar novamente</button></div>}
<section class="panel records-panel">
<form class="records-toolbar audit-filters" (submit)="apply($event)">
  <label class="search"><lucide-icon name="search" [size]="18"/><input aria-label="Usuário de login" placeholder="Usuário de login exato" maxlength="64" [value]="username()" (input)="username.set($any($event.target).value)"/></label>
  <select aria-label="Módulo" [value]="resource()" (change)="resource.set($any($event.target).value)"><option value="">Todos os módulos</option>@for(r of resourceKeys;track r){<option [value]="r" [selected]="r===resource()">{{resourceLabels[r]}}</option>}</select>
  <select aria-label="Ação" [value]="action()" (change)="action.set($any($event.target).value)"><option value="">Todas as ações</option>@for(a of actionKeys;track a){<option [value]="a" [selected]="a===action()">{{actionLabels[a]}}</option>}</select>
  <button type="submit" class="primary" [disabled]="busy()"><lucide-icon name="filter" [size]="16"/> Filtrar</button>
  <button type="button" class="secondary" [disabled]="busy()" (click)="clear()">Limpar</button>
</form>
<div class="table-scroll"><table class="audit-table"><thead><tr><th>Data e hora</th><th>Usuário</th><th>Ação</th><th>Módulo / Registro</th><th>Detalhes</th></tr></thead><tbody>
@for(e of data()?.items??[];track e.id){
  <tr><td><strong>{{e.occurredAt|date:'dd/MM/yyyy'}}</strong><small>{{e.occurredAt|date:'HH:mm:ss'}}</small></td>
  <td><div class="main-cell"><span class="row-icon"><lucide-icon name="user-round" [size]="17"/></span><div><strong>{{e.actorUsername??'Não identificado'}}</strong><small>{{roleLabel(e.actorRole)}}</small></div></div></td>
  <td><span class="badge" [class.negative]="e.action==='LOGIN_FAILURE'||e.action==='DELETE'" [class.positive]="e.action==='LOGIN_SUCCESS'||e.action==='CREATE'" [class.active-tone]="e.action!=='LOGIN_FAILURE'&&e.action!=='DELETE'&&e.action!=='LOGIN_SUCCESS'&&e.action!=='CREATE'">{{actionLabels[e.action]}}</span></td>
  <td><strong>{{resourceLabels[e.resource]}}</strong>@if(e.resourceId){<small class="audit-record-id" [title]="e.resourceId">{{e.resourceId}}</small>}</td>
  <td>{{detail(e)}}</td></tr>
}@empty{<tr><td colspan="5" class="empty">{{busy()?'Carregando eventos…':'Nenhum evento encontrado.'}}</td></tr>}
</tbody></table></div>
<div class="table-footer audit-pages"><span>{{range()}}</span><div><button class="secondary" aria-label="Página anterior" [disabled]="busy()||index()===0" (click)="load(index()-1)"><lucide-icon name="chevron-left" [size]="16"/></button><span>Página {{index()+1}} de {{pages()}}</span><button class="secondary" aria-label="Próxima página" [disabled]="busy()||index()+1>=pages()" (click)="load(index()+1)"><lucide-icon name="chevron-right" [size]="16"/></button></div></div>
</section>
`})
export class AuditComponent{
  private http=inject(HttpClient);private auth=inject(AuthService);private router=inject(Router);
  private dead=false;
  readonly actionLabels=ACTIONS;readonly resourceLabels=RESOURCES;
  readonly actionKeys=Object.keys(ACTIONS) as AuditAction[];readonly resourceKeys=Object.keys(RESOURCES) as AuditResource[];
  data=signal<AuditPage|null>(null);busy=signal(false);problem=signal('');
  username=signal('');action=signal('');resource=signal('');index=signal(0);
  private applied={username:'',resource:'',action:''};
  pages=computed(()=>Math.max(1,Math.ceil((this.data()?.total??0)/25)));
  range=computed(()=>{const d=this.data();return !d||d.total===0?'0 eventos':`${d.page*d.size+1}–${d.page*d.size+d.items.length} de ${d.total} eventos`;});
  constructor(){inject(DestroyRef).onDestroy(()=>this.dead=true);void this.load(0);}
  roleLabel(role:string|null){return role&&Object.hasOwn(ROLE_LABELS,role)?ROLE_LABELS[role as Role]:'—';}
  detail(e:AuditEvent){
    if(e.action==='LOGIN_FAILURE')return 'Credenciais inválidas ou conta inativa';
    if(e.action==='RESET_PASSWORD')return 'Sessões anteriores revogadas';
    if(e.resource==='USER'&&e.detail){
      return e.detail.replace(/ROLE=/g,'Perfil: ').replace(/ACTIVE=/g,'Ativo: ').replace(/ADMIN|SUPERVISOR|OPERATOR|VIEWER/g,r=>ROLE_LABELS[r as Role]).replace(/true/g,'sim').replace(/false/g,'não').replace(/->/g,' → ');
    }
    if(e.action==='TRANSITION'&&e.detail){return ({START:'Início',PAUSE:'Pausa',RESUME:'Retomada',FINISH:'Conclusão',CANCEL:'Cancelamento'} as Record<string,string>)[e.detail]??'—';}
    return e.detail??'—';
  }
  apply(event:Event){event.preventDefault();if(this.busy())return;this.applied={username:this.username().trim(),resource:this.resource(),action:this.action()};void this.load(0);}
  clear(){if(this.busy())return;this.username.set('');this.action.set('');this.resource.set('');this.applied={username:'',resource:'',action:''};void this.load(0);}
  async load(page:number){if(this.busy()||this.dead||page<0)return;
    this.busy.set(true);this.problem.set('');
    let params=new HttpParams().set('page',page).set('size',25);
    for(const [key,value] of Object.entries(this.applied))if(value)params=params.set(key,value);
    try{const data=decodeAuditPage(await firstValueFrom(this.http.get<unknown>('/api/auditoria',{params}).pipe(timeout(15000))));if(!this.dead){this.index.set(data.page);this.data.set(data);}}
    catch(e){if(!this.dead){this.data.set(null);this.problem.set('Não foi possível carregar a auditoria.');if(e instanceof HttpErrorResponse&&e.status===403){try{await this.auth.syncUser();}catch{}if(!this.dead)void this.router.navigateByUrl('/');}}}
    finally{this.busy.set(false);}
  }
}
