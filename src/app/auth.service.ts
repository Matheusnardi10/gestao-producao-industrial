import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession, decodeLogin, decodeUser, safeReturnUrl } from './auth-contract';

@Injectable({providedIn:'root'})
export class AuthService {
  private readonly http=inject(HttpClient);
  private readonly router=inject(Router);
  private readonly sessionState=signal<AuthSession|null>(null);
  private readonly modeState=signal<'postgres'|'local'>('postgres');
  private readonly epochState=signal(0);
  private readonly noticeState=signal('');
  private timer:ReturnType<typeof setTimeout>|undefined;
  readonly mode=this.modeState.asReadonly();
  readonly epoch=this.epochState.asReadonly();
  readonly notice=this.noticeState.asReadonly();
  readonly user=computed(()=>this.sessionState()?.user??null);
  readonly accessible=computed(()=>this.mode()==='local'||this.sessionState()!==null);

  constructor(){
    // Only the explicitly selected demonstration mode is persisted. No JWT or identity in storage.
    try{if(sessionStorage.getItem('industrial-mode')==='local')this.modeState.set('local');}catch{}
    if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)this.expireIfDue();
    });
  }

  allowed():boolean{
    this.expireIfDue(false);
    return this.accessible();
  }
  token():string|null{
    this.expireIfDue();
    return this.sessionState()?.accessToken??null;
  }
  async login(username:string,password:string):Promise<void>{
    const epoch=this.epoch();
    const health=await firstValueFrom(this.http.get<{status:string;storage:string}>('/api/saude').pipe(timeout(12000)));
    if(health.status!=='UP'||health.storage!=='postgres')throw new Error('Inicie o backend com o perfil postgres para acessar os dados reais.');
    const raw=await firstValueFrom(this.http.post<unknown>('/api/auth/login',{username:username.trim(),password}).pipe(timeout(15000)));
    const session=decodeLogin(raw);
    // Validate the current identity before allowing the workspace to render.
    const user=decodeUser(await firstValueFrom(this.http.get<unknown>('/api/auth/me',{
      headers:{Authorization:'Bearer '+session.accessToken}
    }).pipe(timeout(12000))));
    if(user.id!==session.user.id||session.expiresAt<=Date.now()||this.epoch()!==epoch)
      throw new Error('Não foi possível confirmar a sessão. Tente novamente.');
    this.clear(false);
    this.sessionState.set({...session,user});
    this.schedule(session.accessToken,session.expiresAt);
  }
  async syncUser():Promise<void>{
    const current=this.sessionState();
    if(!current) throw new Error('Sessão não autenticada.');
    const user=decodeUser(await firstValueFrom(this.http.get<unknown>('/api/auth/me').pipe(timeout(12000))));
    if(this.sessionState()?.accessToken!==current.accessToken)return;
    if(user.id!==current.user.id){this.invalidate(current.accessToken);throw new Error('Sessão inválida.');}
    this.sessionState.set({...current,user});
  }
  enterDemo(){
    this.clear(false);
    this.modeState.set('local');
    try{sessionStorage.setItem('industrial-mode','local');}catch{}
  }
  clear(showNotice=false){
    if(this.timer!==undefined)clearTimeout(this.timer);
    this.timer=undefined;
    this.sessionState.set(null);this.modeState.set('postgres');
    this.epochState.update(n=>n+1);
    this.noticeState.set(showNotice?'Sua sessão expirou ou foi invalidada. Entre novamente.':'');
    try{sessionStorage.removeItem('industrial-mode');}catch{}
  }
  logout(){
    this.clear(false);
    return this.router.navigateByUrl('/login',{replaceUrl:true});
  }
  invalidate(token:string){
    // Ignore a late 401 from a previous session, including after logout or mode switch.
    if(this.sessionState()?.accessToken!==token)return;
    const returnUrl=safeReturnUrl(this.router.url);
    this.clear(true);
    void this.router.navigate(['/login'],{queryParams:{returnUrl},replaceUrl:true});
  }
  private expireIfDue(redirect=true){
    const s=this.sessionState();
    if(s&&s.expiresAt<=Date.now()){
      if(redirect)this.invalidate(s.accessToken);else this.clear(true);
    }
  }
  private schedule(token:string,expiresAt:number){
    this.timer=setTimeout(()=>this.invalidate(token),Math.max(0,expiresAt-Date.now()));
  }
}

export function loginMessage(error:unknown):string{
  if(error instanceof HttpErrorResponse){
    if(error.status===429){const seconds=Number(error.headers.get('Retry-After'));return 'Muitas tentativas de login. Aguarde '+(Number.isFinite(seconds)&&seconds>0?Math.ceil(seconds):60)+' segundos e tente novamente.';}
    if(error.status===401)return 'Usuário ou senha inválidos. Verifique suas credenciais.';
    if(error.status===400)return 'Verifique o usuário e a senha informados.';
    if(error.status===0||error.status>=500)return 'Não foi possível conectar ao servidor. Verifique se o backend está ativo.';
    return 'Não foi possível entrar. Tente novamente.';
  }
  if(error instanceof Error&&error.name==='TimeoutError')return 'O servidor demorou para responder. Tente novamente.';
  return error instanceof Error?error.message:'Não foi possível entrar.';
}
