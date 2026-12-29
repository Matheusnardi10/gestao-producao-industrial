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
    <div class="sidebar-bottom"><div class="demo-tag"><span class="dot"></span> Ambiente demonstrativo</div><button class="reset" (click)="reset()"><lucide-icon name="rotate-ccw" [size]="16"/> Restaurar dados de exemplo</button><small>Versão 0.6.0</small></div>
  </aside>
  <div class="workspace">
    <header class="topbar"><div class="topbar-left"><button class="icon-btn mobile-toggle" aria-label="Abrir menu" [attr.aria-expanded]="open()" (click)="open.set(!open())"><lucide-icon name="menu"/></button><span class="breadcrumb">Produção industrial <lucide-icon name="chevron-right" [size]="15"/> <strong>{{area()}}</strong></span></div><div class="topbar-right"><span class="local-status"><span class="dot"></span> Dados locais</span></div></header>
    <main class="main" id="conteudo"><router-outlet/></main>
    <footer>Gestão de Produção Industrial <span>•</span> Ambiente de demonstração</footer>
  </div>
</div>
`})
export class AppComponent {
  open=signal(false);
  private store=inject(DataService);
  private router=inject(Router);
  private currentUrl=toSignal(this.router.events.pipe(filter((event):event is NavigationEnd=>event instanceof NavigationEnd),map(event=>event.urlAfterRedirects)),{initialValue:this.router.url});
  area=computed(()=>/^\/(setores|produtos|operadores)(?:[/?]|$)/.test(this.currentUrl())?'Cadastros':'Operação');
  links=[{label:'Visão geral',path:'/',icon:'layout-dashboard'},{label:'Máquinas',path:'/maquinas',icon:'factory'},{label:'Ordens de produção',path:'/ordens',icon:'clipboard-list'},{label:'Apontamentos',path:'/apontamentos',icon:'list-checks'},{label:'Paradas de máquinas',path:'/paradas',icon:'clock-3'},{label:'Qualidade',path:'/qualidade',icon:'package-check'},{label:'Indicadores / OEE',path:'/indicadores',icon:'trending-up'},{label:'Manutenção',path:'/manutencao',icon:'wrench'}];
  catalogs=[{label:'Setores',path:'/setores',icon:'layers'},{label:'Produtos',path:'/produtos',icon:'package'},{label:'Operadores',path:'/operadores',icon:'users'}];
  reset(){if(confirm('Restaurar os dados fictícios? Suas alterações locais serão apagadas.'))this.store.reset();}
}
