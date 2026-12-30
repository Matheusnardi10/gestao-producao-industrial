import { Component, computed, inject, signal, DestroyRef } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { ICONS } from './icons';
import { AuthService } from './auth.service';
import { Role, ROLES, ROLE_LABELS } from './auth-contract';
import { ManagedUser, decodeAccounts, passwordError, userError } from './auth-contract';

@Component({imports:[DatePipe,ICONS],template:`
<section class="page-heading">
  <div><p class="eyebrow">ADMINISTRAÇÃO</p><h1>Usuários</h1><p>Gerencie contas, perfis de acesso e permissões do sistema.</p></div>
  <button class="primary" [disabled]="busy()||!loaded()" (click)="openCreate()"><lucide-icon name="plus" [size]="18"/> Novo usuário</button>
</section>
@if(notice()){<div class="notice" role="status"><lucide-icon name="check-circle-2" [size]="18"/>{{notice()}}<button class="icon-btn" aria-label="Fechar aviso" (click)="notice.set('')"><lucide-icon name="x" [size]="16"/></button></div>}
@if(problem()){<div class="error-toast" role="alert">{{problem()}}<button class="secondary" [disabled]="busy()" (click)="load()">Tentar novamente</button></div>}
<div class="summary-grid users-summary">
  <button class="summary-card" [class.selected]="status()==='all'" (click)="status.set('all')"><span>Total de usuários</span><strong>{{accounts().length}}</strong></button>
  <button class="summary-card" [class.selected]="status()==='active'" (click)="status.set('active')"><span><i class="status-dot positive"></i> Ativos</span><strong>{{activeCount()}}</strong></button>
  <button class="summary-card" [class.selected]="status()==='inactive'" (click)="status.set('inactive')"><span><i class="status-dot negative"></i> Inativos</span><strong>{{accounts().length-activeCount()}}</strong></button>
  <div class="summary-card"><span><lucide-icon name="lock-keyhole" [size]="15"/> Administradores ativos</span><strong>{{adminCount()}}</strong></div>
</div>
<section class="panel records-panel">
  <div class="records-toolbar">
    <label class="search"><lucide-icon name="search" [size]="18"/><input aria-label="Buscar usuários" placeholder="Buscar nome ou usuário..." [value]="search()" (input)="search.set($any($event.target).value)"/></label>
    <select aria-label="Filtrar perfil" [value]="roleFilter()" (change)="roleFilter.set($any($event.target).value)"><option value="all">Todos os perfis</option>@for(role of roles;track role){<option [value]="role">{{labels[role]}}</option>}</select>
    <select aria-label="Filtrar status" [value]="status()" (change)="status.set($any($event.target).value)"><option value="all">Todos os status</option><option value="active">Ativo</option><option value="inactive">Inativo</option></select>
    <span class="result-count">{{filtered().length}} de {{accounts().length}} usuários</span>
    <button class="icon-btn" aria-label="Atualizar usuários" title="Atualizar usuários" [disabled]="busy()" (click)="load()"><lucide-icon name="rotate-ccw" [size]="18"/></button>
  </div>
  <div class="table-scroll"><table><thead><tr><th>Usuário</th><th>Perfil de acesso</th><th>Status</th><th>Última alteração</th><th class="actions-cell">Ações</th></tr></thead><tbody>
  @for(account of filtered();track account.id){
    <tr><td><div class="main-cell"><span class="row-icon"><lucide-icon name="user-round" [size]="18"/></span><div><strong>{{account.name}} @if(account.id===auth.user()?.id){<span class="badge neutral">Você</span>}</strong><small>{{account.username}}</small></div></div></td>
    <td><span class="badge" [class.active-tone]="account.role==='ADMIN'" [class.neutral]="account.role!=='ADMIN'">{{labels[account.role]}}</span></td>
    <td><span class="badge" [class.positive]="account.active" [class.negative]="!account.active">{{account.active?'Ativo':'Inativo'}}</span></td>
    <td>{{account.updatedAt|date:'dd/MM/yyyy HH:mm'}}</td>
    <td class="actions-cell"><button class="icon-btn" [disabled]="busy()" [attr.aria-label]="'Editar '+account.username" title="Editar usuário" (click)="openEdit(account)"><lucide-icon name="pencil" [size]="17"/></button><button class="icon-btn" [disabled]="busy()" [attr.aria-label]="'Redefinir senha de '+account.username" title="Redefinir senha" (click)="openPassword(account)"><lucide-icon name="lock-keyhole" [size]="17"/></button></td></tr>
  }@empty{<tr><td colspan="5" class="empty">{{busy()?'Carregando usuários…':'Nenhum usuário encontrado.'}}</td></tr>}
  </tbody></table></div>
  <div class="table-footer">Contas inativas não podem acessar o sistema. Não é necessário excluir usuários para suspender o acesso.</div>
</section>
@if(dialog();as kind){
<div class="dialog-backdrop" (keydown.escape)="close()" (click)="close()">
  <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title" (click)="$event.stopPropagation()">
    <header class="dialog-header"><div><h2 id="user-dialog-title">{{kind==='create'?'Novo usuário':kind==='edit'?'Editar usuário':'Redefinir senha'}}</h2><p>{{kind==='create'?'Cadastre uma conta de acesso.':selected()?.username}}</p></div><button class="icon-btn" aria-label="Fechar" [disabled]="saving()" (click)="close()"><lucide-icon name="x" [size]="20"/></button></header>
    <form (submit)="save($event)" novalidate>
      <div class="form-grid">
        @if(kind!=='password'){
          <label class="span-two">Nome completo<input autocomplete="off" maxlength="120" [value]="name()" (input)="name.set($any($event.target).value)" /></label>
          <label class="span-two">Usuário<input autocomplete="off" autocapitalize="none" maxlength="64" [disabled]="kind==='edit'" [value]="username()" (input)="username.set($any($event.target).value)"/><small class="field-hint">O usuário de login não pode ser alterado após o cadastro.</small></label>
          <label>Perfil de acesso<select [disabled]="self()" [value]="role()" (change)="role.set($any($event.target).value)">@for(r of roles;track r){<option [value]="r" [selected]="r===role()">{{labels[r]}}</option>}</select></label>
          @if(kind==='edit'){<label>Status<select [disabled]="self()" [value]="active()?'active':'inactive'" (change)="active.set($any($event.target).value==='active')"><option value="active" [selected]="active()">Ativo</option><option value="inactive" [selected]="!active()">Inativo</option></select></label>}
          @if(self()){<p class="span-two field-hint">Seu próprio perfil e status estão protegidos contra alterações.</p>}
        }
        @if(kind!=='edit'){
          <label class="span-two">Nova senha<div class="user-password"><input [type]="show()?'text':'password'" autocomplete="new-password" [value]="password()" (input)="password.set($any($event.target).value)"/><button type="button" class="icon-btn" [attr.aria-label]="show()?'Ocultar senha':'Mostrar senha'" (click)="show.set(!show())"><lucide-icon [name]="show()?'eye-off':'eye'" [size]="18"/></button></div><small class="field-hint">Mínimo de 12 caracteres; máximo de 72 bytes UTF-8.</small></label>
          <label class="span-two">Confirmar senha<input [type]="show()?'text':'password'" autocomplete="new-password" [value]="confirmation()" (input)="confirmation.set($any($event.target).value)"/></label>
          @if(kind==='password'){<p class="span-two field-hint">A redefinição invalida as sessões anteriores. @if(self()){Você precisará entrar novamente.}</p>}
        }
      </div>
      @if(formError()){<p class="form-error" role="alert">{{formError()}}</p>}
      <div class="dialog-footer"><button type="button" class="secondary" [disabled]="saving()" (click)="close()">Cancelar</button><button type="submit" class="primary" [disabled]="saving()">{{saving()?'Salvando…':kind==='password'?'Redefinir senha':'Salvar usuário'}}</button></div>
    </form>
  </section>
</div>}
`})
export class UsersComponent{
  readonly auth=inject(AuthService);
  private http=inject(HttpClient); private router=inject(Router);
  private destroyed=false;
  readonly labels=ROLE_LABELS; readonly roles=ROLES;
  accounts=signal<ManagedUser[]>([]); busy=signal(false); loaded=signal(false);
  problem=signal(''); notice=signal(''); search=signal(''); roleFilter=signal('all');status=signal('all');
  activeCount=computed(()=>this.accounts().filter(a=>a.active).length);
  adminCount=computed(()=>this.accounts().filter(a=>a.active&&a.role==='ADMIN').length);
  filtered=computed(()=>{const q=this.search().trim().toLocaleLowerCase('pt-BR');return this.accounts().filter(a=>(!q||(a.name+' '+a.username).toLocaleLowerCase('pt-BR').includes(q))&&(this.roleFilter()==='all'||a.role===this.roleFilter())&&(this.status()==='all'||a.active===(this.status()==='active')));});
  dialog=signal<'create'|'edit'|'password'|null>(null);selected=signal<ManagedUser|null>(null);
  self=computed(()=>this.selected()?.id===this.auth.user()?.id&&!!this.selected());
  name=signal('');username=signal('');role=signal<Role>('VIEWER');active=signal(true);
  password=signal('');confirmation=signal('');show=signal(false);saving=signal(false);formError=signal('');
  constructor(){inject(DestroyRef).onDestroy(()=>{this.destroyed=true;this.clearPassword();});void this.load();}
  private clearPassword(){this.password.set('');this.confirmation.set('');this.show.set(false);}
  private message(e:unknown){if(e instanceof HttpErrorResponse){if(e.status===403)return 'Seu perfil não permite administrar usuários.';if(e.status===0||e.status>=500)return 'Não foi possível comunicar com a API.';if(typeof e.error?.message==='string')return e.error.message;}return e instanceof Error?e.message:'Não foi possível concluir a operação.';}
  private async permissionLost(e:unknown){if(e instanceof HttpErrorResponse&&e.status===403){this.accounts.set([]);this.loaded.set(false);try{await this.auth.syncUser();}catch{}if(!this.destroyed&&this.auth.user()?.role!=='ADMIN')void this.router.navigateByUrl('/');}}
  async load(){if(this.busy()||this.destroyed)return;this.busy.set(true);this.problem.set('');
    try{const rows=decodeAccounts(await firstValueFrom(this.http.get<unknown>('/api/usuarios').pipe(timeout(15000))));if(!this.destroyed){this.accounts.set(rows);this.loaded.set(true);}}
    catch(e){if(!this.destroyed){this.accounts.set([]);this.loaded.set(false);this.problem.set(this.message(e));await this.permissionLost(e);}}
    finally{this.busy.set(false);}
  }
  openCreate(){this.selected.set(null);this.name.set('');this.username.set('');this.role.set('VIEWER');this.active.set(true);this.prepare('create');}
  openEdit(a:ManagedUser){this.selected.set(a);this.name.set(a.name);this.username.set(a.username);this.role.set(a.role);this.active.set(a.active);this.prepare('edit');}
  openPassword(a:ManagedUser){this.selected.set(a);this.prepare('password');}
  private prepare(kind:'create'|'edit'|'password'){this.clearPassword();this.formError.set('');this.notice.set('');this.dialog.set(kind);}
  close(){if(!this.saving()){this.dialog.set(null);this.selected.set(null);this.clearPassword();this.formError.set('');}}
  async save(event:Event){
    event.preventDefault();const kind=this.dialog(),account=this.selected();if(!kind||this.saving())return;
    const error=(kind!=='password'?userError(this.name(),this.username(),this.role(),kind==='create'):'')||(kind!=='edit'?passwordError(this.password(),this.confirmation()):'');
    if(error){this.formError.set(error);return;}
    const own=this.self();this.saving.set(true);this.formError.set('');
    try{
      const details={name:this.name().trim(),role:this.role()};
      const request=kind==='create'?this.http.post('/api/usuarios',{...details,username:this.username().trim().toLowerCase(),password:this.password()}):
        kind==='edit'?this.http.put('/api/usuarios/'+account!.id,{...details,active:this.active()}):
          this.http.put('/api/usuarios/'+account!.id+'/senha',{password:this.password()});
      await firstValueFrom(request.pipe(timeout(20000)));
      if(this.destroyed)return;
      this.saving.set(false);this.close();
      if(kind==='password'&&own){await this.auth.logout();return;}
      if(kind==='edit'&&own)await this.auth.syncUser();
      this.notice.set(kind==='password'?'Senha redefinida. Sessões anteriores foram invalidadas.':'Usuário salvo com sucesso.');
      await this.load();
    }catch(e){if(!this.destroyed){this.formError.set(this.message(e));await this.permissionLost(e);if(e instanceof HttpErrorResponse&&e.status===403){this.saving.set(false);this.close();this.problem.set(this.message(e));}}}
    finally{this.saving.set(false);}
  }
}
