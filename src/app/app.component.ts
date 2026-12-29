import { Component, signal, inject, computed } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { ICONS } from './icons';
import { DataService } from './data.service';
@Component({selector:'app-root',imports:[RouterLink,RouterLinkActive,RouterOutlet,ICONS],template:`
<div class="shell">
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
    </nav>
    <div class="sidebar-bottom"><div class="demo-tag"><span class="dot" [class.offline]="store.mode()==='postgres'&&!store.ready()"></span> {{store.mode()==='postgres'?'Banco de dados':'Ambiente demonstrativo'}}</div>
    <button class="reset" [disabled]="store.busy()" (click)="changeMode()"><lucide-icon name="layers" [size]="16"/> {{store.mode()==='postgres'?'Usar demonstração local':'Conectar ao PostgreSQL'}}</button>
    @if(store.mode()==='local'){<button class="reset" (click)="reset()"><lucide-icon name="rotate-ccw" [size]="16"/> Restaurar dados de exemplo</button>}
    <small>Versão 0.8.0</small></div>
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
</div>
`})
export class AppComponent {
  open=signal(false);
  readonly store=inject(DataService);
  private router=inject(Router);
  private currentUrl=toSignal(this.router.events.pipe(filter((event):event is NavigationEnd=>event instanceof NavigationEnd),map(event=>event.urlAfterRedirects)),{initialValue:this.router.url});
  area=computed(()=>/^\/(setores|produtos|operadores)(?:[/?]|$)/.test(this.currentUrl())?'Cadastros':'Operação');
  links=[{label:'Visão geral',path:'/',icon:'layout-dashboard'},{label:'Máquinas',path:'/maquinas',icon:'factory'},{label:'Ordens de produção',path:'/ordens',icon:'clipboard-list'},{label:'Apontamentos',path:'/apontamentos',icon:'list-checks'},{label:'Paradas de máquinas',path:'/paradas',icon:'clock-3'},{label:'Qualidade',path:'/qualidade',icon:'package-check'},{label:'Indicadores / OEE',path:'/indicadores',icon:'trending-up'},{label:'Manutenção',path:'/manutencao',icon:'wrench'}];
  catalogs=[{label:'Setores',path:'/setores',icon:'layers'},{label:'Produtos',path:'/produtos',icon:'package'},{label:'Operadores',path:'/operadores',icon:'users'}];
  changeMode(){
    const target=this.store.mode()==='postgres'?'local':'postgres';
    if(confirm(target==='local'?'Abrir a demonstração local? Os dados do banco não serão alterados.':'Conectar aos dados do PostgreSQL? Os dados locais não serão importados.')){this.open.set(false);void this.router.navigateByUrl('/');void this.store.selectMode(target);}
  }
  reset(){if(confirm('Restaurar os dados fictícios? Suas alterações locais serão apagadas.'))this.store.reset();}
}
