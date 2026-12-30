import { Component, signal, inject, computed } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { ICONS } from './icons';
import { DataService } from './data.service';
import { AuthService } from './auth.service';
import { ROLE_LABELS } from './auth-contract';
@Component({providers:[DataService],imports:[RouterLink,RouterLinkActive,RouterOutlet,ICONS],template:`
@if(auth.accessible()){<div class="shell">
  @if(open()){<button class="scrim" aria-label="Fechar menu" (click)="open.set(false)"></button>}
  <aside class="sidebar" [class.open]="open()">
    <a class="identity" routerLink="/" (click)="open.set(false)"><span class="brand-icon"><lucide-icon name="factory" [size]="25"/></span><span>Gestão de produção<small>Industrial</small></span></a>
    <div class="nav-caption">OPERAÇÃO</div>
    <nav aria-label="Menu principal">
      @for(link of links;track link.path){
        <a [routerLink]="link.path" routerLinkActive="active" [routerLinkActiveOptions]="{paths:link.path==='/'?'exact':'subset',queryParams:'ignored',matrixParams:'ignored',fragment:'ignored'}" ariaCurrentWhenActive="page" (click)="open.set(false)"><lucide-icon [name]="link.icon" [size]="19"/><span>{{link.label}}</span></a>
      }
      <div class="nav-caption catalog-caption">CADASTROS</div>
      @for(link of catalogs;track link.path){<a [routerLink]="link.path" routerLinkActive="active" [routerLinkActiveOptions]="{paths:'subset',queryParams:'ignored',matrixParams:'ignored',fragment:'ignored'}" ariaCurrentWhenActive="page" (click)="open.set(false)"><lucide-icon [name]="link.icon" [size]="19"/><span>{{link.label}}</span></a>}
      @if(auth.mode()==='postgres'&&auth.user()?.role==='ADMIN'){
        <div class="nav-caption catalog-caption">ADMINISTRAÇÃO</div>
        <a routerLink="/usuarios" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="open.set(false)"><lucide-icon name="lock-keyhole" [size]="19"/><span>Usuários</span></a>
        <a routerLink="/auditoria" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="open.set(false)"><lucide-icon name="clipboard-list" [size]="19"/><span>Auditoria</span></a>
      }
    </nav>
    <div class="sidebar-bottom"><div class="demo-tag"><span class="dot" [class.offline]="store.mode()==='postgres'&&!store.ready()"></span> {{store.mode()==='postgres'?'Banco de dados':'Ambiente demonstrativo'}}</div>
    <button class="reset" [disabled]="store.busy()" (click)="changeMode()"><lucide-icon name="layers" [size]="16"/> {{store.mode()==='postgres'?'Usar demonstração local':'Conectar ao PostgreSQL'}}</button>
    @if(store.mode()==='local'){<button class="reset" (click)="reset()"><lucide-icon name="rotate-ccw" [size]="16"/> Restaurar dados de exemplo</button>}
    @if(auth.user();as user){<div class="sidebar-account"><span class="account-avatar"><lucide-icon name="user-round" [size]="20"/></span><div><strong [title]="user.name">{{user.name}}</strong><small>{{roleLabels[user.role]}}</small></div><button class="sidebar-logout" title="Sair" aria-label="Sair" (click)="logout()"><lucide-icon name="log-out" [size]="19"/></button></div>}
    <small>Versão 0.9.4</small></div>
  </aside>
  <div class="workspace">
    <header class="topbar"><div class="topbar-left"><button class="icon-btn mobile-toggle" aria-label="Abrir menu" [attr.aria-expanded]="open()" (click)="open.set(!open())"><lucide-icon name="menu"/></button><span class="breadcrumb">Produção industrial <lucide-icon name="chevron-right" [size]="15"/> <strong>{{area()}}</strong></span></div><div class="topbar-right"><span class="local-status" role="status"><span class="dot" [class.offline]="store.mode()==='postgres'&&!store.ready()"></span>{{store.mode()==='local'?'Dados locais':store.busy()?'Sincronizando…':store.ready()?'PostgreSQL conectado':'API indisponível'}}</span>
    @if(store.mode()==='postgres'){<button class="icon-btn" [disabled]="store.busy()" aria-label="Atualizar dados da API" title="Atualizar dados da API" (click)="store.refresh()"><lucide-icon name="rotate-ccw" [size]="18"/></button>}</div></header>
    <main class="main" id="conteudo">
    @if(store.ready()){<router-outlet/>}
    @else{<section class="panel connection-panel" aria-live="polite"><lucide-icon [name]="store.busy()?'activity':'circle-alert'" [size]="30"/>
      @if(store.busy()){<h1>Conectando ao PostgreSQL</h1><p>Aguarde enquanto os dados são carregados.</p>}
      @else{<h1>Não foi possível carregar os dados</h1><p>{{store.problem()}}</p><p>Verifique se o backend está ativo na porta 8080 com o perfil postgres.</p><button class="primary" (click)="store.refresh()"><lucide-icon name="rotate-ccw" [size]="17"/> Tentar novamente</button>}
      <p class="connection-hint">A demonstração local é independente e não salva dados no PostgreSQL.</p>
    </section>}
    </main>
    <footer>Gestão de Produção Industrial <span>•</span> {{store.mode()==='local'?'Ambiente de demonstração':'Dados da API PostgreSQL'}}</footer>
  </div>
</div>}
`})
export class WorkspaceComponent {
  open=signal(false);
  readonly store=inject(DataService);
  readonly auth=inject(AuthService);
  readonly roleLabels=ROLE_LABELS;
  private router=inject(Router);
  private currentUrl=toSignal(this.router.events.pipe(filter((event):event is NavigationEnd=>event instanceof NavigationEnd),map(event=>event.urlAfterRedirects)),{initialValue:this.router.url});
  area=computed(()=>/^\/(usuarios|auditoria)(?:[/?]|$)/.test(this.currentUrl())?'Administração':/^\/(setores|produtos|operadores)(?:[/?]|$)/.test(this.currentUrl())?'Cadastros':'Operação');
  links=[{label:'Visão geral',path:'/',icon:'layout-dashboard'},{label:'Máquinas',path:'/maquinas',icon:'factory'},{label:'Ordens de produção',path:'/ordens',icon:'clipboard-list'},{label:'Apontamentos',path:'/apontamentos',icon:'list-checks'},{label:'Paradas de máquinas',path:'/paradas',icon:'clock-3'},{label:'Qualidade',path:'/qualidade',icon:'package-check'},{label:'Indicadores / OEE',path:'/indicadores',icon:'trending-up'},{label:'Manutenção',path:'/manutencao',icon:'wrench'}];
  catalogs=[{label:'Setores',path:'/setores',icon:'layers'},{label:'Produtos',path:'/produtos',icon:'package'},{label:'Operadores',path:'/operadores',icon:'users'}];
  async changeMode(){
    if(this.store.busy())return;
    const target=this.store.mode()==='postgres'?'local':'postgres';
    if(!confirm(target==='local'?'Sair da conta e abrir a demonstração local? Os dados do banco não serão alterados.':'Voltar para o login do PostgreSQL? Os dados locais não serão importados.'))return;
    this.open.set(false);
    await this.auth.logout();
    if(target==='local'){this.auth.enterDemo();await this.router.navigateByUrl('/',{replaceUrl:true});}
  }
  logout(){this.open.set(false);void this.auth.logout();}
  reset(){if(confirm('Restaurar os dados fictícios? Suas alterações locais serão apagadas.'))this.store.reset();}
}
