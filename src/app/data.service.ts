import { Injectable, signal, inject, DestroyRef } from '@angular/core';
import { Collection, IndustrialData, RecordData, Order, Entry, OrderAction, makeSeed, migrateLegacy, migrateProduction, validateRecord, deletionError, transitionOrder, appendEvent, NewDowntime, startDowntime, endDowntime, ProductionPeriod, validatePeriod } from './models';
import { ApiService, apiMessage } from './api.service';
import { AuthService } from './auth.service';
import { canManage, canCreateEntryOrStop } from './auth-contract';
import { HttpErrorResponse } from '@angular/common/http';
import { emptyData, endpoints, recordPayload, transitionPayload, stopPayload, periodPayload } from './api-contract';
const KEY='industrial-demo-v6';
const PREVIOUS_KEY='industrial-demo-v3';
const LEGACY_KEY='industrial-demo-v1';
@Injectable()
export class DataService {
  private api=inject(ApiService);
  private auth=inject(AuthService);
  private scopeEpoch=this.auth.epoch();
  private destroyed=false;
  private state=signal<IndustrialData>(emptyData());
  private modeState=signal<'postgres'|'local'>(this.auth.mode());
  private busyState=signal(false);
  private readyState=signal(false);
  private problemState=signal('');
  readonly mode=this.modeState.asReadonly();
  readonly busy=this.busyState.asReadonly();
  readonly ready=this.readyState.asReadonly();
  readonly problem=this.problemState.asReadonly();
  constructor(){
    inject(DestroyRef).onDestroy(()=>{this.destroyed=true;this.state.set(emptyData());this.readyState.set(false);});
    if(this.mode()==='local'){this.state.set(this.load());this.readyState.set(true);}
    else void this.refresh();
  }
  private current(){return !this.destroyed&&this.auth.accessible()&&this.auth.epoch()===this.scopeEpoch;}
  canManage(){return this.current()&&canManage(this.auth.user()?.role??null,this.mode()==='local');}
  canLog(){return this.current()&&canCreateEntryOrStop(this.auth.user()?.role??null,this.mode()==='local');}
  canCreate(collection:Collection){return this.canManage()||(collection==='entries'&&this.canLog());}
  private async loadRemote(){
    if(!this.current())return;
    await this.auth.syncUser();
    if(!this.current())return;
    const snapshot=await this.api.snapshot();
    if(!this.current())return;
    this.state.set(snapshot);
    this.readyState.set(true);this.problemState.set('');
  }
  async refresh(){
    if(this.mode()!=='postgres'||this.busy()||!this.current())return;
    this.busyState.set(true);
    try{await this.loadRemote();}
    catch(e){if(this.current()){this.readyState.set(false);this.problemState.set(apiMessage(e));}}
    finally{this.busyState.set(false);}
  }
  private async mutate(action:()=>Promise<unknown>):Promise<string|null>{
    if(!this.current())return 'Sessão encerrada.';
    if(this.busy())return 'Aguarde a operação em andamento.';
    if(!this.ready())return 'Atualize a conexão antes de continuar.';
    this.busyState.set(true);
    try{
      try{await this.api.assertPostgres();}
      catch(e){this.readyState.set(false);this.problemState.set(apiMessage(e));return this.problem();}
      if(!this.current())return 'Sessão encerrada.';
      try{await action();}
      catch(e){
        const message=apiMessage(e);
        if(e instanceof HttpErrorResponse&&e.status>=400&&e.status<500)return message;
        // Network interruptions can occur after commit. Never automatically retry a mutation.
        this.readyState.set(false);
        this.problemState.set('Não foi possível confirmar a operação. Atualize os dados antes de tentar novamente. '+message);
        return this.problem();
      }
      if(!this.current())return null;
      // Write confirmed. Failure to refresh is a distinct, visible state, not a failed write.
      try{await this.loadRemote();}
      catch(e){this.readyState.set(false);this.problemState.set('Operação confirmada, mas não foi possível atualizar os dados. '+apiMessage(e));}
      return null;
    }finally{this.busyState.set(false);}
  }
  readonly data = this.state.asReadonly();
  private load():IndustrialData {
    try{
      for(const key of [KEY,'industrial-demo-v5','industrial-demo-v4',PREVIOUS_KEY]){
        const raw=localStorage.getItem(key);if(!raw)continue;
        const parsed=JSON.parse(raw);
        if(['machines','orders','entries','maintenance','sectors','products','operators'].every(k=>Array.isArray(parsed[k]))){
          const migrated=migrateProduction(parsed);
          try{localStorage.setItem(KEY,JSON.stringify(migrated));}catch{/* memory fallback */}
          return migrated;
        }
      }
      const old=localStorage.getItem(LEGACY_KEY);
      if(old){
        const parsed=JSON.parse(old);
        if(['machines','orders','entries','maintenance'].every(k=>Array.isArray(parsed[k]))){
          const migrated=migrateLegacy(parsed);
          try{localStorage.setItem(KEY,JSON.stringify(migrated));}catch{/* memory fallback */}
          return migrated;
        }
      }
    }catch{/* demo remains usable without storage */}
    const seed=makeSeed();
    try{localStorage.setItem(KEY,JSON.stringify(seed));}catch{/* memory fallback */}
    return seed;
  }
  private persist(data:IndustrialData) {
    this.state.set(data);
    try{localStorage.setItem(KEY,JSON.stringify(data));}catch{/* in-memory fallback */}
  }
  private saveLocal(collection:Collection, record:RecordData):string|null{
    const data=this.data(),rows:RecordData[]=data[collection],previous=rows.find(r=>r.id===record.id);
    if(collection==='entries'&&(record as Entry).scrap===0)record={...record,reason:'',scrapCategory:''} as Entry;
    const error=validateRecord(data,collection,record);if(error)return error;
    if(collection==='orders'){
      const o=record as Order,old=previous as Order|undefined;
      const changes=old?(['productId','machineId','target','due','priority'] as const).filter(k=>o[k]!==old[k]).map(k=>({productId:'produto',machineId:'máquina',target:'meta',due:'prazo',priority:'prioridade'}[k])):[];
      const base={...o,history:old?.history??[]};
      record=old?(changes.length?appendEvent(base,'Ordem editada','Campos alterados: '+changes.join(', ')+'.'):base):appendEvent(base,'Criada','Ordem cadastrada com status planejada.');
    }
    let updated:IndustrialData={...data,[collection]:previous?rows.map(r=>r.id===record.id?record:r):[record,...rows]};
    if(collection==='entries'){
      const e=record as Entry,old=previous as Entry|undefined;
      const detail=old?`${e.id}: aprovadas ${old.good} → ${e.good}, refugos ${old.scrap} → ${e.scrap}.`:`${e.id}: ${e.good} aprovadas e ${e.scrap} refugos.`;
      updated={...updated,orders:updated.orders.map(o=>o.id===e.orderId?appendEvent(o,old?'Apontamento editado':'Apontamento registrado',detail):o)};
    }
    this.persist(updated);return null;
  }
  private removeLocal(collection:Collection,id:string):string|null{
    const data=this.data(),error=deletionError(data,collection,id);if(error)return error;
    let updated:IndustrialData={...data,[collection]:data[collection].filter(r=>r.id!==id)};
    if(collection==='entries'){
      const e=data.entries.find(e=>e.id===id);
      if(e)updated={...updated,orders:updated.orders.map(o=>o.id===e.orderId?appendEvent(o,'Apontamento excluído',`${e.id}: ${e.good} aprovadas e ${e.scrap} refugos removidos.`):o)};
    }
    this.persist(updated);return null;
  }
  private transitionLocal(id:string,action:OrderAction,reason=''):string|null{
    const result=transitionOrder(this.data(),id,action,reason);
    if(result.error)return result.error;
    this.persist(result.data);return null;
  }
  private startStopLocal(input:NewDowntime):string|null{const result=startDowntime(this.data(),input);if(!result.error)this.persist(result.data);return result.error;}
  private endStopLocal(id:string):string|null{const result=endDowntime(this.data(),id);if(!result.error)this.persist(result.data);return result.error;}
  private savePeriodLocal(period:ProductionPeriod):string|null{
    const data=this.data(),error=validatePeriod(data,period);if(error)return error;
    if(data.periods.some(p=>p.id===period.id))return 'Já existe uma apuração para esta máquina, data e turno. Remova-a para corrigir os parâmetros.';
    this.persist({...data,periods:[period,...data.periods]});return null;
  }
  private removePeriodLocal(id:string){this.persist({...this.data(),periods:this.data().periods.filter(p=>p.id!==id)});}
  async save(collection:Collection,record:RecordData,editing=false):Promise<string|null>{
    if(!(editing?this.canManage():this.canCreate(collection)))return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local')return this.saveLocal(collection,record);
    let payload:Record<string,unknown>;
    try{payload=recordPayload(collection,record);}catch(e){return apiMessage(e);}
    return this.mutate(()=>this.api.request(editing?'PUT':'POST',endpoints[collection]+(editing?'/'+encodeURIComponent(record.id):''),payload));
  }
  async remove(collection:Collection,id:string):Promise<string|null>{
    if(!this.canManage())return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local')return this.removeLocal(collection,id);
    return this.mutate(()=>this.api.request('DELETE',endpoints[collection]+'/'+encodeURIComponent(id)));
  }
  async transition(id:string,action:OrderAction,reason=''):Promise<string|null>{
    if(!this.canManage())return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local')return this.transitionLocal(id,action,reason);
    return this.mutate(()=>this.api.request('POST','ordens/'+encodeURIComponent(id)+'/transicoes',transitionPayload(action,reason)));
  }
  async startStop(input:NewDowntime):Promise<string|null>{
    if(!this.canLog())return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local')return this.startStopLocal(input);
    let payload:unknown;try{payload=stopPayload(input);}catch(e){return apiMessage(e);}
    return this.mutate(()=>this.api.request('POST','paradas',payload));
  }
  async endStop(id:string):Promise<string|null>{
    if(!this.canLog())return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local')return this.endStopLocal(id);
    return this.mutate(()=>this.api.request('POST','paradas/'+encodeURIComponent(id)+'/encerrar'));
  }
  async savePeriod(period:ProductionPeriod):Promise<string|null>{
    if(!this.canManage())return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local')return this.savePeriodLocal(period);
    let payload:unknown;try{payload=periodPayload(period);}catch(e){return apiMessage(e);}
    return this.mutate(()=>this.api.request('POST','apuracoes',payload));
  }
  async removePeriod(id:string):Promise<string|null>{
    if(!this.canManage())return 'Seu perfil não permite esta operação.';
    if(this.mode()==='local'){this.removePeriodLocal(id);return null;}
    const apiId=this.data().periods.find(p=>p.id===id)?.apiId;
    if(!apiId)return 'Apuração não encontrada. Atualize os dados.';
    return this.mutate(()=>this.api.request('DELETE','apuracoes/'+encodeURIComponent(apiId)));
  }
  nextId(collection:Collection):string{
    if(this.mode()==='postgres')return 'NOVO';
    const prefix={machines:'M',orders:'OP',entries:'AP',maintenance:'MT',sectors:'ST',products:'PR',operators:'OPR'}[collection];
    const start=collection==='orders'||collection==='entries'?1000:0;
    const numbers=this.data()[collection].map(r=>Number(r.id.split('-')[1])||0);
    // Never reuse an entry identifier already recorded in production history.
    if(collection==='entries')for(const o of this.data().orders)for(const e of o.history)for(const match of e.detail.matchAll(/\bAP-(\d+)\b/g))numbers.push(Number(match[1]));
    return prefix+'-'+String(Math.max(start,...numbers)+1).padStart(3,'0');
  }
  reset(){if(this.current()&&this.mode()==='local')this.persist(makeSeed());}
}
