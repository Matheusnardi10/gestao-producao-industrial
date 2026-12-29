import type { Collection, IndustrialData, RecordData, Machine, Order, Entry, Maintenance, Sector, Product, Operator, ProductionPeriod, Downtime, NewDowntime, OrderAction, Shift, ProductionEventType } from './models';

export const endpoints:Record<Collection,string>={sectors:'setores',products:'produtos',operators:'operadores',machines:'maquinas',orders:'ordens',entries:'apontamentos',maintenance:'manutencoes'};
const catalog={ACTIVE:'Ativo',INACTIVE:'Inativo'} as const;
const machine={OPERATING:'Operando',STOPPED:'Parada',MAINTENANCE:'Manutenção'} as const;
const order={PLANNED:'Planejada',IN_PROGRESS:'Em produção',PAUSED:'Pausada',COMPLETED:'Concluída',CANCELLED:'Cancelada'} as const;
const priority={NORMAL:'Normal',HIGH:'Alta',URGENT:'Urgente'} as const;
const shift={FIRST:'1º turno',SECOND:'2º turno',THIRD:'3º turno'} as const;
const scrap={DIMENSIONAL:'Desvio dimensional',FINISH:'Acabamento irregular',CRACK_DEFORMATION:'Trinca / deformação',MATERIAL:'Defeito de material',ASSEMBLY:'Montagem incorreta',OTHER:'Outros'} as const;
const maintenanceType={PREVENTIVE:'Preventiva',CORRECTIVE:'Corretiva'} as const;
const maintenanceStatus={SCHEDULED:'Agendada',IN_PROGRESS:'Em execução',COMPLETED:'Concluída'} as const;
const stopReason={MECHANICAL:'Falha mecânica',ELECTRICAL:'Falha elétrica',SETUP:'Setup / troca de ferramenta',MATERIAL_SHORTAGE:'Falta de material',PLANNED_MAINTENANCE:'Manutenção planejada',OTHER:'Outros'} as const;
const stopKind={PLANNED:'Planejada',UNPLANNED:'Não planejada'} as const;
const eventType:Record<string,ProductionEventType>={CREATED:'Criada',UPDATED:'Ordem editada',START:'Iniciada',PAUSE:'Pausada',RESUME:'Retomada',FINISH:'Concluída',CANCEL:'Cancelada',ENTRY_CREATED:'Apontamento registrado',ENTRY_UPDATED:'Apontamento editado',ENTRY_DELETED:'Apontamento excluído',STOP_STARTED:'Pausada',STOP_ENDED:'Parada encerrada'};
const actions:Record<OrderAction,string>={start:'START',pause:'PAUSE',resume:'RESUME',finish:'FINISH',cancel:'CANCEL'};

function decode<T extends Record<string,string>>(map:T,code:unknown):T[keyof T]{
  if(typeof code!=='string'||!Object.hasOwn(map,code))throw new Error('Código desconhecido recebido da API: '+String(code));
  return map[code as keyof T];
}
function encode(map:Record<string,string>,label:unknown):string{
  const code=Object.keys(map).find(key=>map[key]===label);
  if(!code)throw new Error('Selecione uma opção válida.');
  return code;
}
type Row=Record<string,unknown>;
function row(value:unknown):Row{if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Resposta da API inválida.');return value as Row;}
function rows(value:unknown):Row[]{if(!Array.isArray(value))throw new Error('Resposta da API incompleta.');return value.map(row);}
function str(value:unknown):string{if(typeof value!=='string')throw new Error('Campo de texto inválido na API.');return value;}
function num(value:unknown):number{if(typeof value!=='number'||!Number.isFinite(value))throw new Error('Campo numérico inválido na API.');return value;}
const optional=(v:unknown)=>v==null?'':str(v);
const nullable=(v:unknown)=>v==null?null:str(v);
export function emptyData():IndustrialData{return {sectors:[],products:[],operators:[],machines:[],orders:[],entries:[],maintenance:[],downtimes:[],periods:[]};}

/** The API owns IDs, dates and state. Translate stable wire codes only for presentation. */
export function decodeSnapshot(value:unknown):IndustrialData{
  const root=row(value);
  return {
    sectors:rows(root['sectors']).map(r=>({id:str(r['id']),name:str(r['name']),description:str(r['description']),status:decode(catalog,r['status'])})),
    products:rows(root['products']).map(r=>({id:str(r['id']),code:str(r['code']),name:str(r['name']),description:str(r['description']),status:decode(catalog,r['status'])})),
    operators:rows(root['operators']).map(r=>({id:str(r['id']),registration:str(r['registration']),name:str(r['name']),sectorId:optional(r['sectorId']),status:decode(catalog,r['status'])})),
    machines:rows(root['machines']).map(r=>({id:str(r['id']),name:str(r['name']),sectorId:str(r['sectorId']),status:decode(machine,r['status']),capacity:num(r['capacity'])})),
    orders:rows(root['orders']).map(r=>{
      const id=str(r['id']);
      return {id,productId:str(r['productId']),machineId:str(r['machineId']),target:num(r['target']),due:str(r['due']),priority:decode(priority,r['priority']),status:decode(order,r['status']),
        history:rows(r['history']).map((e,i)=>({id:id+'-EV-'+(i+1),type:decode(eventType,e['type']),timestamp:str(e['timestamp']),detail:str(e['detail']),status:decode(order,e['status'])}))};
    }),
    entries:rows(root['entries']).map(r=>({id:str(r['id']),orderId:str(r['orderId']),date:str(r['date']),shift:decode(shift,r['shift']),operatorId:str(r['operatorId']),good:num(r['good']),scrap:num(r['scrap']),scrapCategory:r['scrapCategory']==null?'':decode(scrap,r['scrapCategory']),reason:str(r['reason'])})),
    maintenance:rows(root['maintenance']).map(r=>({id:str(r['id']),machineId:str(r['machineId']),type:decode(maintenanceType,r['type']),date:str(r['date']),responsible:str(r['responsible']),description:str(r['description']),status:decode(maintenanceStatus,r['status'])})),
    downtimes:rows(root['downtimes']).map(r=>({id:str(r['id']),machineId:str(r['machineId']),orderId:nullable(r['orderId']),reason:decode(stopReason,r['reason']),kind:decode(stopKind,r['kind']),description:str(r['description']),startedAt:str(r['startedAt']),endedAt:nullable(r['endedAt'])})),
    periods:rows(root['periods']).map(r=>{
      const machineId=str(r['machineId']),date=str(r['date']),decodedShift=decode(shift,r['shift']);
      // UI calculations use a composite key; DELETE uses the server's independent UUID.
      return {id:machineId+'|'+date+'|'+decodedShift,apiId:str(r['id']),machineId,date,shift:decodedShift,startAt:str(r['startAt']),endAt:str(r['endAt']),idealRate:num(r['idealRate']),confirmedAt:str(r['confirmedAt'])};
    })
  };
}
export function recordPayload(collection:Collection,record:RecordData):Record<string,unknown>{
  switch(collection){
    case 'sectors':{const r=record as Sector;return {name:r.name,description:r.description,status:encode(catalog,r.status)};}
    case 'products':{const r=record as Product;return {code:r.code,name:r.name,description:r.description,status:encode(catalog,r.status)};}
    case 'operators':{const r=record as Operator;return {registration:r.registration,name:r.name,sectorId:r.sectorId||null,status:encode(catalog,r.status)};}
    case 'machines':{const r=record as Machine;return {name:r.name,sectorId:r.sectorId,capacity:r.capacity,status:encode(machine,r.status)};}
    case 'orders':{const r=record as Order;return {productId:r.productId,machineId:r.machineId,target:r.target,due:r.due,priority:encode(priority,r.priority)};}
    case 'entries':{const r=record as Entry;return {orderId:r.orderId,date:r.date,shift:encode(shift,r.shift),operatorId:r.operatorId,good:r.good,scrap:r.scrap,scrapCategory:r.scrap>0?encode(scrap,r.scrapCategory):null,reason:r.scrap>0?r.reason:''};}
    case 'maintenance':{const r=record as Maintenance;return {machineId:r.machineId,type:encode(maintenanceType,r.type),date:r.date,responsible:r.responsible,description:r.description,status:encode(maintenanceStatus,r.status)};}
  }
}
export function transitionPayload(action:OrderAction,reason:string){return {action:actions[action],reason};}
export function stopPayload(input:NewDowntime){return {machineId:input.machineId,reason:encode(stopReason,input.reason),kind:encode(stopKind,input.kind),description:input.description};}
export function periodPayload(period:ProductionPeriod){return {machineId:period.machineId,date:period.date,shift:encode(shift,period.shift),startAt:period.startAt,endAt:period.endAt,idealRate:period.idealRate,confirmed:true};}
