import { Injectable, signal } from '@angular/core';
import { Collection, IndustrialData, RecordData, Order, Entry, OrderAction, makeSeed, migrateLegacy, migrateProduction, validateRecord, deletionError, transitionOrder, appendEvent, NewDowntime, startDowntime, endDowntime, ProductionPeriod, validatePeriod } from './models';
const KEY='industrial-demo-v6';
const PREVIOUS_KEY='industrial-demo-v3';
const LEGACY_KEY='industrial-demo-v1';
@Injectable({providedIn:'root'})
export class DataService {
  private state = signal<IndustrialData>(this.load());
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
  save(collection:Collection, record:RecordData):string|null{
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
  remove(collection:Collection,id:string):string|null{
    const data=this.data(),error=deletionError(data,collection,id);if(error)return error;
    let updated:IndustrialData={...data,[collection]:data[collection].filter(r=>r.id!==id)};
    if(collection==='entries'){
      const e=data.entries.find(e=>e.id===id);
      if(e)updated={...updated,orders:updated.orders.map(o=>o.id===e.orderId?appendEvent(o,'Apontamento excluído',`${e.id}: ${e.good} aprovadas e ${e.scrap} refugos removidos.`):o)};
    }
    this.persist(updated);return null;
  }
  transition(id:string,action:OrderAction,reason=''):string|null{
    const result=transitionOrder(this.data(),id,action,reason);
    if(result.error)return result.error;
    this.persist(result.data);return null;
  }
  startStop(input:NewDowntime):string|null{const result=startDowntime(this.data(),input);if(!result.error)this.persist(result.data);return result.error;}
  endStop(id:string):string|null{const result=endDowntime(this.data(),id);if(!result.error)this.persist(result.data);return result.error;}
  savePeriod(period:ProductionPeriod):string|null{
    const data=this.data(),error=validatePeriod(data,period);if(error)return error;
    if(data.periods.some(p=>p.id===period.id))return 'Já existe uma apuração para esta máquina, data e turno. Remova-a para corrigir os parâmetros.';
    this.persist({...data,periods:[period,...data.periods]});return null;
  }
  removePeriod(id:string){this.persist({...this.data(),periods:this.data().periods.filter(p=>p.id!==id)});}
  nextId(collection:Collection):string{
    const prefix={machines:'M',orders:'OP',entries:'AP',maintenance:'MT',sectors:'ST',products:'PR',operators:'OPR'}[collection];
    const start=collection==='orders'||collection==='entries'?1000:0;
    const numbers=this.data()[collection].map(r=>Number(r.id.split('-')[1])||0);
    // Never reuse an entry identifier already recorded in production history.
    if(collection==='entries')for(const o of this.data().orders)for(const e of o.history)for(const match of e.detail.matchAll(/\bAP-(\d+)\b/g))numbers.push(Number(match[1]));
    return prefix+'-'+String(Math.max(start,...numbers)+1).padStart(3,'0');
  }
  reset(){this.persist(makeSeed());}
}
