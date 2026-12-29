import { Injectable, signal } from '@angular/core';
import { Collection, IndustrialData, RecordData, makeSeed, migrateLegacy, validateRecord, deletionError } from './models';
const KEY='industrial-demo-v3';
const LEGACY_KEY='industrial-demo-v1';
@Injectable({providedIn:'root'})
export class DataService {
  private state = signal<IndustrialData>(this.load());
  readonly data = this.state.asReadonly();
  private load():IndustrialData {
    try {
      const current=localStorage.getItem(KEY);
      if(current){
        const parsed=JSON.parse(current);
        if(['machines','orders','entries','maintenance','sectors','products','operators'].every(k=>Array.isArray(parsed[k])))return parsed;
      }
      // Read prior version on the first visit only. The original storage remains untouched.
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
    try {localStorage.setItem(KEY,JSON.stringify(data));}catch{/* in-memory fallback */}
  }
  save(collection:Collection, record:RecordData):string|null{
    const data=this.data(),rows:RecordData[]=data[collection];
    const error=validateRecord(data,collection,record);
    if(error)return error;
    this.persist({...data,[collection]:rows.some(r=>r.id===record.id)?rows.map(r=>r.id===record.id?record:r):[record,...rows]});
    return null;
  }
  remove(collection:Collection,id:string):string|null{
    const data=this.data(),error=deletionError(data,collection,id);
    if(error)return error;
    this.persist({...data,[collection]:data[collection].filter(r=>r.id!==id)});
    return null;
  }
  nextId(collection:Collection):string{
    const prefix={machines:'M',orders:'OP',entries:'AP',maintenance:'MT',sectors:'ST',products:'PR',operators:'OPR'}[collection];
    const start=collection==='orders'||collection==='entries'?1000:0;
    const next=Math.max(start,...this.data()[collection].map(r=>Number(r.id.split('-')[1])||0))+1;
    return prefix+'-'+String(next).padStart(3,'0');
  }
  reset(){this.persist(makeSeed());}
}
