import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ICONS } from './icons';
import { AuthService, loginMessage } from './auth.service';
import { safeReturnUrl } from './auth-contract';

@Component({imports:[ICONS],template:`
<main class="login-layout">
  <section class="login-overview" aria-labelledby="system-title">
    <div class="login-identity"><span class="brand-icon"><lucide-icon name="factory" [size]="27"/></span><span>Gestão de produção<small>Industrial</small></span></div>
    <div class="login-overview-content">
      <h1 id="system-title">Gestão da produção<br/>em um só lugar.</h1>
      <p>Acompanhe as ordens, o desempenho dos equipamentos e os indicadores da operação industrial.</p>
      <ul class="login-feature-list">
        <li><span><lucide-icon name="clipboard-list" [size]="21"/></span>Ordens de produção e apontamentos</li>
        <li><span><lucide-icon name="factory" [size]="21"/></span>Máquinas e manutenção</li>
        <li><span><lucide-icon name="trending-up" [size]="21"/></span>Qualidade e indicadores OEE</li>
      </ul>
    </div>
    <p class="login-overview-footer">Sistema em desenvolvimento · Versão 0.9.4</p>
  </section>
  <section class="login-main" aria-labelledby="login-title">
    <div class="login-card">
      <div class="login-card-icon"><lucide-icon name="lock-keyhole" [size]="25"/></div>
      <h2 id="login-title">Acesse sua conta</h2>
      <p class="login-intro">Entre com seu usuário para acessar os dados da produção industrial.</p>
      @if(auth.notice()&&!error()){<div class="login-notice" role="status"><lucide-icon name="circle-alert" [size]="18"/> {{auth.notice()}}</div>}
      <form (submit)="submit($event)" class="login-form">
        <label for="login-username">Usuário</label>
        <div class="login-input"><lucide-icon name="user-round" [size]="19"/><input id="login-username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" [disabled]="busy()" [value]="username()" (input)="username.set($any($event.target).value)" required maxlength="64" placeholder="Informe seu usuário"/></div>
        <label for="login-password">Senha</label>
        <div class="login-input"><lucide-icon name="lock-keyhole" [size]="19"/><input id="login-password" name="password" [type]="visible()?'text':'password'" autocomplete="current-password" [value]="password()" (input)="password.set($any($event.target).value)" [disabled]="busy()" required maxlength="72" placeholder="Informe sua senha"/><button type="button" class="login-reveal" (click)="visible.set(!visible())" [attr.aria-label]="visible()?'Ocultar senha':'Mostrar senha'" [attr.aria-pressed]="visible()"><lucide-icon [name]="visible()?'eye-off':'eye'" [size]="19"/></button></div>
        @if(error()){<div class="login-error" role="alert"><lucide-icon name="circle-alert" [size]="18"/><span>{{error()}}</span></div>}
        <button type="submit" class="primary login-submit" [disabled]="busy()||!username().trim()||!password()">{{busy()?'Entrando…':'Entrar'}}<lucide-icon [name]="busy()?'activity':'arrow-right'" [size]="19"/></button>
      </form>
      <div class="login-divider"><span></span><small>ou</small><span></span></div>
      <button type="button" class="secondary login-demo" [disabled]="busy()" (click)="demo()"><lucide-icon name="layers" [size]="18"/> Usar demonstração local</button>
      <p class="login-disclaimer">A demonstração usa dados fictícios, sem acessar ou alterar o banco de dados.</p>
    </div>
  </section>
</main>
`})
export class LoginComponent {
  readonly auth=inject(AuthService);
  private router=inject(Router);
  private route=inject(ActivatedRoute);
  username=signal('');
  password=signal('');
  visible=signal(false);
  busy=signal(false);
  error=signal('');
  async submit(event:Event){
    event.preventDefault();
    if(this.busy()||!this.username().trim()||!this.password())return;
    this.busy.set(true);this.error.set('');this.visible.set(false);
    try{
      await this.auth.login(this.username(),this.password());
      this.password.set('');
      await this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')),{replaceUrl:true});
    }catch(error){this.error.set(loginMessage(error));}
    finally{this.password.set('');this.busy.set(false);}
  }
  async demo(){
    if(this.busy())return;
    this.auth.enterDemo();
    await this.router.navigateByUrl('/',{replaceUrl:true});
  }
}
