import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideZonelessChangeDetection, importProvidersFrom, LOCALE_ID } from '@angular/core';
import { ICON_PROVIDERS } from './app/icons';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { AppComponent } from './app/app.component';
import { DashboardComponent } from './app/dashboard.component';
import { RecordsComponent } from './app/records.component';
import { DetailComponent } from './app/detail.component';
import { StopsComponent } from './app/stops.component';
import { QualityComponent } from './app/quality.component';
import { IndicatorsComponent } from './app/indicators.component';
registerLocaleData(localePt);
bootstrapApplication(AppComponent,{providers:[provideHttpClient(),{provide:LOCALE_ID,useValue:'pt-BR'},importProvidersFrom(ICON_PROVIDERS),provideZonelessChangeDetection(),provideRouter([
  {path:'',component:DashboardComponent,title:'Visão geral | Gestão de Produção'},
  {path:'maquinas/:id',component:DetailComponent,data:{kind:'machine'},title:'Detalhes da máquina | Gestão de Produção'},
  {path:'ordens/:id',component:DetailComponent,data:{kind:'order'},title:'Detalhes da ordem | Gestão de Produção'},
  {path:'maquinas',component:RecordsComponent,data:{section:'machines'},title:'Máquinas | Gestão de Produção'},
  {path:'ordens',component:RecordsComponent,data:{section:'orders'},title:'Ordens de produção | Gestão de Produção'},
  {path:'apontamentos',component:RecordsComponent,data:{section:'entries'},title:'Apontamentos | Gestão de Produção'},
  {path:'paradas',component:StopsComponent,title:'Paradas | Gestão de Produção'},
  {path:'indicadores',component:IndicatorsComponent,title:'Indicadores industriais | Gestão de Produção'},
  {path:'qualidade',component:QualityComponent,title:'Qualidade | Gestão de Produção'},
  {path:'manutencao',component:RecordsComponent,data:{section:'maintenance'},title:'Manutenção | Gestão de Produção'},
  {path:'setores',component:RecordsComponent,data:{section:'sectors'},title:'Setores | Gestão de Produção'},
  {path:'produtos',component:RecordsComponent,data:{section:'products'},title:'Produtos | Gestão de Produção'},
  {path:'operadores',component:RecordsComponent,data:{section:'operators'},title:'Operadores | Gestão de Produção'},
  {path:'**',redirectTo:''}
])]}).catch(console.error);
