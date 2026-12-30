import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { decodeSnapshot } from './api-contract';

@Injectable({providedIn:'root'})
export class ApiService {
  private http=inject(HttpClient);
  async assertPostgres(){
    const health=await firstValueFrom(this.http.get<{status:string;storage:string}>('/api/saude').pipe(timeout(12000)));
    if(health?.status!=='UP'||health.storage!=='postgres')throw new Error('Inicie o backend com o perfil postgres. A API não está usando o PostgreSQL.');
  }
  async snapshot(){
    await this.assertPostgres();
    return decodeSnapshot(await firstValueFrom(this.http.get<unknown>('/api/snapshot').pipe(timeout(12000))));
  }
  async request(method:'POST'|'PUT'|'DELETE',path:string,body?:unknown){
    return firstValueFrom(this.http.request<unknown>(method,'/api/'+path,{body}).pipe(timeout(35000)));
  }
}
export function apiMessage(error:unknown):string{
  if(error instanceof HttpErrorResponse){
    if(error.status===401)return 'Sessão expirada ou inválida. Entre novamente.';
    if(error.status===0||error.status>=500)return 'Não foi possível comunicar com a API. Verifique o backend e o PostgreSQL.';
    if(typeof error.error?.message==='string'){
      const fields=error.error.fields;
      const details=fields&&typeof fields==='object'?Object.values(fields).filter(v=>typeof v==='string').join(' '):'';
      return error.error.message+(details?' '+details:'');
    }
    return 'A API recusou a operação (HTTP '+error.status+').';
  }
  if(error instanceof Error&&error.name==='TimeoutError')return 'Tempo de resposta excedido. Verifique o backend.';
  return error instanceof Error?error.message:'Erro ao comunicar com a API.';
}
