export type MachineStatus = 'Operando' | 'Parada' | 'Manutenção';
export type OrderStatus = 'Planejada' | 'Em produção' | 'Pausada' | 'Concluída' | 'Cancelada';
export type OrderAction = 'start'|'pause'|'resume'|'finish'|'cancel';
export type ProductionEventType = 'Criada'|'Importada'|'Iniciada'|'Pausada'|'Retomada'|'Concluída'|'Cancelada'|'Ordem editada'|'Apontamento registrado'|'Apontamento editado'|'Apontamento excluído'|'Parada encerrada';
export interface ProductionEvent {id:string; type:ProductionEventType; timestamp:string; detail:string; status:OrderStatus}
export type MaintenanceStatus = 'Agendada' | 'Em execução' | 'Concluída';
export interface Machine { id: string; name: string; sectorId: string; status: MachineStatus; capacity: number }
export interface Order { id: string; productId: string; machineId: string; target: number; due: string; priority: 'Normal'|'Alta'|'Urgente'; status: OrderStatus; history:ProductionEvent[] }
export interface Entry { id: string; orderId: string; date: string; shift: string; operatorId: string; good: number; scrap: number; reason: string; scrapCategory?: ScrapCategory | '' }
export interface Maintenance { id: string; machineId: string; type: 'Preventiva'|'Corretiva'; date: string; responsible: string; description: string; status: MaintenanceStatus }
export type CatalogStatus = 'Ativo'|'Inativo';
export interface Sector {id:string; name:string; description:string; status:CatalogStatus}
export interface Product {id:string; code:string; name:string; description:string; status:CatalogStatus}
export interface Operator {id:string; registration:string; name:string; sectorId:string; status:CatalogStatus}
export const SCRAP_CATEGORIES = ['Desvio dimensional','Acabamento irregular','Trinca / deformação','Defeito de material','Montagem incorreta','Outros'] as const;
export type ScrapCategory = typeof SCRAP_CATEGORIES[number] | 'Não classificado';
export const STOP_REASONS = ['Falha mecânica','Falha elétrica','Setup / troca de ferramenta','Falta de material','Manutenção planejada','Outros'] as const;
export type StopReason = typeof STOP_REASONS[number];
export type StopKind = 'Planejada'|'Não planejada';
export interface Downtime {id:string;machineId:string;orderId:string|null;reason:StopReason;kind:StopKind;description:string;startedAt:string;endedAt:string|null}
export const SHIFTS=['1º turno','2º turno','3º turno'] as const;
export type Shift=typeof SHIFTS[number];
export interface ProductionPeriod {id:string;apiId?:string;machineId:string;date:string;shift:Shift;startAt:string;endAt:string;idealRate:number;confirmedAt:string}
export interface IndustrialData { periods: ProductionPeriod[]; downtimes: Downtime[]; machines: Machine[]; orders: Order[]; entries: Entry[]; maintenance: Maintenance[]; sectors:Sector[]; products:Product[]; operators:Operator[] }
export type Collection = Exclude<keyof IndustrialData,'downtimes'|'periods'>;
export type CatalogCollection = 'sectors'|'products'|'operators';
export type RecordData = Machine | Order | Entry | Maintenance | Sector | Product | Operator;
type LegacyMachine=Omit<Machine,'sectorId'>&{sector:string};
type LegacyOrder=Omit<Order,'productId'|'history'>&{product:string};
type LegacyEntry=Omit<Entry,'operatorId'>&{operator:string};
export interface LegacyData {machines:LegacyMachine[];orders:LegacyOrder[];entries:LegacyEntry[];maintenance:Maintenance[]}
export function day(offset = 0, base = new Date()): string {
  const d = new Date(base); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export function validDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const parsed=new Date(value+'T12:00:00');return Number.isFinite(parsed.getTime())&&day(0,parsed)===value;}
export function totals(entries: Entry[]) {
  const good = entries.reduce((a,e)=>a+e.good,0), scrap = entries.reduce((a,e)=>a+e.scrap,0);
  return { good, scrap, produced: good+scrap, quality: good+scrap ? good/(good+scrap)*100 : null };
}
export function progress(order: Order, entries: Entry[]): number {
  return order.target > 0 ? totals(entries.filter(e=>e.orderId===order.id)).good/order.target*100 : 0;
}
export function makeLegacySeed(): LegacyData {
  const machines: LegacyMachine[] = [
    {id:'M-001',name:'Torno CNC 01',sector:'Usinagem',status:'Operando',capacity:120},
    {id:'M-002',name:'Torno CNC 02',sector:'Usinagem',status:'Operando',capacity:100},
    {id:'M-003',name:'Centro de usinagem 01',sector:'Usinagem',status:'Manutenção',capacity:85},
    {id:'M-004',name:'Prensa hidráulica 01',sector:'Estamparia',status:'Operando',capacity:180},
    {id:'M-005',name:'Retificadora 01',sector:'Acabamento',status:'Parada',capacity:75},
    {id:'M-006',name:'Torno CNC 03',sector:'Usinagem',status:'Operando',capacity:110}
  ];
  const orders: LegacyOrder[] = [
    {id:'OP-1001', product:'Eixo de transmissão',machineId:'M-001',target:1800,due:day(2),priority:'Alta',status:'Em produção'},
    {id:'OP-1002', product:'Bucha de aço',machineId:'M-002',target:2000,due:day(3),priority:'Normal',status:'Em produção'},
    {id:'OP-1003', product:'Suporte de fixação',machineId:'M-004',target:2500,due:day(1),priority:'Urgente',status:'Em produção'},
    {id:'OP-1004', product:'Flange usinada',machineId:'M-006',target:500,due:day(-1),priority:'Normal',status:'Concluída'},
    {id:'OP-1005', product:'Anel espaçador',machineId:'M-005',target:650,due:day(5),priority:'Normal',status:'Planejada'}
  ];
  const entries: LegacyEntry[] = [];
  const quantities = [[155,180,210],[150,190,220],[170,220,200],[190,180,230],[200,235,250],[180,230,240],[215,255,310]];
  quantities.forEach((q,i)=>q.forEach((good,j)=>entries.push({id:'AP-'+(1001+i*3+j),orderId:orders[j].id,date:day(i-6),shift:j===1?'2º turno':'1º turno',operator:['Ana Costa','Rafael Lima','Bruno Alves'][j],good,scrap:3+(i+j)%7,reason:'Desvio dimensional'})));
  entries.push({id:'AP-1022',orderId:'OP-1004',date:day(-1),shift:'1º turno',operator:'Ana Costa',good:500,scrap:8,reason:'Acabamento irregular'});
  return {machines,orders,entries,maintenance:[
    {id:'MT-001',machineId:'M-003',type:'Corretiva',date:day(),responsible:'Equipe mecânica',description:'Inspeção do sistema de lubrificação',status:'Em execução'},
    {id:'MT-002',machineId:'M-001',type:'Preventiva',date:day(2),responsible:'Equipe mecânica',description:'Verificação de ferramentas e alinhamento',status:'Agendada'},
    {id:'MT-003',machineId:'M-005',type:'Preventiva',date:day(4),responsible:'Equipe elétrica',description:'Revisão do painel elétrico',status:'Agendada'},
    {id:'MT-004',machineId:'M-004',type:'Preventiva',date:day(-2),responsible:'Equipe mecânica',description:'Troca de filtros hidráulicos',status:'Concluída'}
  ]};
}

/** Convert previous text associations into persistent IDs, preserving operational records. */
export function migrateLegacy(old:LegacyData):IndustrialData {
  const sectors:Sector[]=[],products:Product[]=[],operators:Operator[]=[];
  const id=(prefix:string,n:number)=>prefix+'-'+String(n).padStart(3,'0');
  const clean=(name:string)=>name.trim()||'Não informado';
  function sector(name:string){
    name=clean(name);
    const found=sectors.find(x=>x.name===name);
    if(found)return found.id;
    const record:Sector={id:id('ST',sectors.length+1),name,description:'',status:'Ativo'};
    sectors.push(record);return record.id;
  }
  function product(name:string){
    name=clean(name);
    const found=products.find(x=>x.name===name);
    if(found)return found.id;
    const key=id('PR',products.length+1);
    products.push({id:key,code:key,name,description:'',status:'Ativo'});return key;
  }
  function operator(name:string){
    name=clean(name);
    const found=operators.find(x=>x.name===name);
    if(found)return found.id;
    const key=id('OPR',operators.length+1);
    operators.push({id:key,registration:key,name,sectorId:'',status:'Ativo'});return key;
  }
  const machines=old.machines.map(({sector:name,...m})=>({...m,sectorId:sector(name)}));
  const orders=old.orders.map(({product:name,...o})=>({...o,productId:product(name),history:[]}));
  const entries=old.entries.map(({operator:name,...e})=>({...e,operatorId:operator(name)}));
  return migrateProduction({machines,orders,entries,maintenance:old.maintenance.map(m=>({...m})),sectors,products,operators});
}
export function makeSeed():IndustrialData {
  const data=migrateLegacy(makeLegacySeed());
  // Only the sample catalog receives illustrative descriptions and assignments.
  const descriptions:Record<string,string>={'Usinagem':'Tornos CNC e centros de usinagem','Estamparia':'Prensas e conformação de peças','Acabamento':'Retífica e acabamento final'};
  data.sectors=data.sectors.map(s=>({...s,description:descriptions[s.name]??''}));
  data.operators=data.operators.map(o=>({...o,sectorId:data.sectors.find(s=>s.name===(o.name==='Bruno Alves'?'Estamparia':'Usinagem'))?.id??''}));
  const sampleStart=new Date(day(-1)+'T09:00:00');
  data.downtimes=[{id:'PD-001',machineId:'M-001',orderId:null,reason:'Setup / troca de ferramenta',kind:'Planejada',description:'Troca de ferramenta (exemplo).',startedAt:sampleStart.toISOString(),endedAt:new Date(sampleStart.getTime()+25*60000).toISOString()},
    {id:'PD-002',machineId:'M-004',orderId:null,reason:'Falha elétrica',kind:'Não planejada',description:'Revisão do sensor (exemplo).',startedAt:sampleStart.toISOString(),endedAt:new Date(sampleStart.getTime()+40*60000).toISOString()}];
  // Demonstration periods only: never infer planned times from imported records.
  const observed=new Map<string,ProductionPeriod>();
  for(const e of data.entries.filter(e=>e.date<day())){
    const m=data.machines.find(m=>m.id===data.orders.find(o=>o.id===e.orderId)?.machineId);
    if(!m||!SHIFTS.includes(e.shift as Shift))continue;
    const shift=e.shift as Shift,window=shiftWindow(e.date,shift);
    if(!window)continue;
    const id=periodId(m.id,e.date,shift);
    observed.set(id,{id,machineId:m.id,date:e.date,shift,startAt:window.startAt,endAt:window.endAt,idealRate:m.capacity,confirmedAt:new Date().toISOString()});
  }
  data.periods=[...observed.values()];
  return data;
}
export function referenceName(data:IndustrialData,collection:CatalogCollection,id:string){return data[collection].find(r=>r.id===id)?.name??(id||'Não definido');}
export function catalogUsage(data:IndustrialData,collection:CatalogCollection,id:string):number{
  if(collection==='sectors')return data.machines.filter(m=>m.sectorId===id).length+data.operators.filter(o=>o.sectorId===id).length;
  if(collection==='products')return data.orders.filter(o=>o.productId===id).length;
  return data.entries.filter(e=>e.operatorId===id).length;
}
/** Inactive catalog items can be retained on an existing record but cannot be newly assigned. */
export function validateCatalogLink(data:IndustrialData,collection:CatalogCollection,id:string,previousId?:string,optional=false):string|null{
  if(!id&&optional)return null;
  const item=data[collection].find(r=>r.id===id);
  if(!item)return 'Selecione um cadastro existente.';
  if(item.status==='Inativo'&&id!==previousId)return 'Não é possível vincular um cadastro inativo.';
  return null;
}
export function appendEvent(order:Order,type:ProductionEventType,detail:string,timestamp=new Date().toISOString()):Order{
  const history=order.history??[];
  const sequence=Math.max(0,...history.map(e=>Number(e.id.split('-').at(-1))||0))+1;
  return {...order,history:[...history,{id:order.id+'-EV-'+sequence,type,timestamp,detail,status:order.status}]};
}
/** Preserve original operational state and record the actual migration time only. */
export function migrateProduction(data:Omit<IndustrialData,'orders'|'downtimes'|'periods'>&{periods?:ProductionPeriod[];downtimes?:Downtime[];orders:(Omit<Order,'history'>&{history?:ProductionEvent[]})[]},timestamp=new Date().toISOString()):IndustrialData{
  return {...data,periods:data.periods??[],downtimes:data.downtimes??[],entries:data.entries.map(e=>({...e,scrapCategory:e.scrap>0?(e.scrapCategory??SCRAP_CATEGORIES.find(c=>normalizeSearch(c)===normalizeSearch(e.reason??''))??'Não classificado'):''})),orders:data.orders.map(o=>{
    const normalized:Order={...o,history:o.history??[]};
    return normalized.history.length?normalized:appendEvent(normalized,'Importada','Estado anterior preservado: '+o.status+'. Não há horários históricos nesta versão.',timestamp);
  })};
}
export function isOpen(status:OrderStatus){return status!=='Concluída'&&status!=='Cancelada';}
export function activeOrdersFor(data:IndustrialData,machineId:string){return data.orders.filter(o=>o.machineId===machineId&&o.status==='Em produção');}
export function machineAvailability(data:IndustrialData,machineId:string,ignoreOrderId=''):'Disponível'|'Em uso'|'Indisponível'{
  const m=data.machines.find(m=>m.id===machineId);
  if(!m||m.status!=='Operando'||data.downtimes.some(x=>x.machineId===machineId&&!x.endedAt)||data.maintenance.some(x=>x.machineId===machineId&&x.status==='Em execução'))return 'Indisponível';
  if(activeOrdersFor(data,machineId).some(o=>o.id!==ignoreOrderId))return 'Em uso';
  return 'Disponível';
}
export function transitionError(data:IndustrialData,order:Order,action:OrderAction,reason=''):string|null{
  if(!isOpen(order.status))return 'Esta ordem já está encerrada.';
  if(action==='start'&&order.status!=='Planejada'||action==='resume'&&order.status!=='Pausada'||action==='pause'&&order.status!=='Em produção'||action==='finish'&&!['Em produção','Pausada'].includes(order.status))return 'Esta ação não é permitida no estado atual.';
  if((action==='pause'||action==='cancel')&&!reason.trim())return 'Informe o motivo da '+(action==='pause'?'pausa.':'cancelamento.');
  if(action==='start'||action==='resume'){
    const availability=machineAvailability(data,order.machineId,order.id);
    if(availability==='Em uso')return 'A máquina já possui uma ordem em produção.';
    if(availability==='Indisponível')return 'A máquina está parada, em manutenção ou indisponível.';
  }
  if(action==='finish'&&orderMetrics(order,data.entries).remaining>0)return 'A quantidade aprovada ainda não atingiu a meta planejada.';
  return null;
}
export function transitionOrder(data:IndustrialData,id:string,action:OrderAction,reason='',timestamp=new Date().toISOString()):{data:IndustrialData;error:string|null}{
  const order=data.orders.find(o=>o.id===id);
  if(!order)return {data,error:'Ordem não encontrada.'};
  const error=transitionError(data,order,action,reason);
  if(error)return {data,error};
  const next:Record<OrderAction,{status:OrderStatus;type:ProductionEventType;detail:string}>={
    start:{status:'Em produção',type:'Iniciada',detail:'Produção iniciada.'},
    pause:{status:'Pausada',type:'Pausada',detail:'Motivo: '+reason.trim()},
    resume:{status:'Em produção',type:'Retomada',detail:'Produção retomada.'},
    finish:{status:'Concluída',type:'Concluída',detail:'Meta de peças aprovadas atingida.'},
    cancel:{status:'Cancelada',type:'Cancelada',detail:'Motivo: '+reason.trim()}
  };
  const n=next[action],updated=appendEvent({...order,status:n.status},n.type,n.detail,timestamp);
  return {data:{...data,orders:data.orders.map(o=>o.id===id?updated:o)},error:null};
}
export function entryError(data:IndustrialData,e:Entry,previous?:Entry,today=day()):string|null{
  const order=data.orders.find(o=>o.id===e.orderId);
  if(!order)return 'Selecione uma ordem existente.';
  if(order.status!=='Em produção')return 'Apontamentos só podem ser registrados ou alterados em ordens em produção.';
  if(previous&&e.orderId!==previous.orderId)return 'O vínculo da ordem não pode ser alterado após registrar o apontamento.';
  if(machineAvailability(data,order.machineId,order.id)!=='Disponível')return 'Resolva a indisponibilidade ou o conflito da máquina antes de apontar produção.';
  if(!Number.isSafeInteger(e.good)||!Number.isSafeInteger(e.scrap)||e.good<0||e.scrap<0||e.good+e.scrap<=0)return 'Informe quantidades inteiras não negativas e pelo menos uma peça.';
  if(e.scrap>0&&!e.reason.trim())return 'Informe o motivo do refugo.';
  if(e.scrap>0&&!SCRAP_CATEGORIES.some(c=>c===e.scrapCategory))return 'Selecione a classificação do refugo.';
  if(!validDate(e.date)||e.date>today)return 'Informe uma data válida, não futura.';
  const started=order.history.find(h=>h.type==='Iniciada');
  if(started&&e.date<day(0,new Date(started.timestamp)))return 'A data do apontamento é anterior ao início da ordem.';
  const current=orderMetrics(order,data.entries).good,after=current-(previous?.good??0)+e.good;
  if(after>order.target&&after>current)return 'As peças aprovadas ultrapassam a quantidade planejada. Ajuste a meta antes de registrar.';
  return null;
}
export function validateRecord(data:IndustrialData,collection:Collection,record:RecordData):string|null{
  const previous=data[collection].find(r=>r.id===record.id);
  switch(collection){
    case 'machines':{
      const m=record as Machine;
      if(m.status!=='Operando'&&activeOrdersFor(data,m.id).length)return 'Pause as ordens em produção antes de deixar a máquina indisponível.';
      if(!Number.isSafeInteger(m.capacity)||m.capacity<=0)return 'Informe uma capacidade positiva.';
      return validateCatalogLink(data,'sectors',m.sectorId,(previous as Machine|undefined)?.sectorId);
    }
    case 'orders':{
      const o=record as Order,old=previous as Order|undefined;
      if(!validDate(o.due))return 'Informe um prazo válido.';
      if(!Number.isSafeInteger(o.target)||o.target<=0)return 'Informe uma meta inteira positiva.';
      if(!old&&o.status!=='Planejada')return 'Uma nova ordem deve começar como planejada.';
      if(old){
        if(!isOpen(old.status))return 'Ordens encerradas não podem ser editadas.';
        if(o.status!==old.status)return 'Altere a situação pelas ações do fluxo de produção.';
        if((old.status!=='Planejada'||data.entries.some(e=>e.orderId===o.id))&&(o.machineId!==old.machineId||o.productId!==old.productId))return 'Produto e máquina não podem ser alterados após iniciar a ordem ou registrar produção.';
        if(o.target<orderMetrics(old,data.entries).good&&o.target!==old.target)return 'A meta não pode ser inferior às peças já aprovadas.';
      }
      if(!data.machines.some(m=>m.id===o.machineId))return 'Selecione uma máquina existente.';
      return validateCatalogLink(data,'products',o.productId,(previous as Order|undefined)?.productId);
    }
    case 'entries':{
      const e=record as Entry;
      return entryError(data,e,previous as Entry|undefined)??validateCatalogLink(data,'operators',e.operatorId,(previous as Entry|undefined)?.operatorId);
    }
    case 'maintenance':{
      const m=record as Maintenance;
      if(!validDate(m.date))return 'Informe uma data válida.';
      if(!data.machines.some(x=>x.id===m.machineId))return 'Selecione uma máquina existente.';
      if(m.status==='Em execução'&&activeOrdersFor(data,m.machineId).length)return 'Pause a ordem em produção antes de iniciar a manutenção.';
      if(m.status==='Em execução'&&data.maintenance.some(x=>x.id!==m.id&&x.machineId===m.machineId&&x.status==='Em execução'))return 'Já existe uma manutenção em execução nesta máquina.';
      return null;
    }
    case 'sectors':case 'products':case 'operators':{
      const item=record as Sector|Product|Operator;
      if(!item.name.trim())return 'Informe o nome.';
      if(!['Ativo','Inativo'].includes(item.status))return 'Selecione uma situação válida.';
      if(collection==='sectors'&&data.sectors.some(s=>s.id!==item.id&&normalizeSearch(s.name)===normalizeSearch(item.name)))return 'Já existe um setor com esse nome.';
      if(collection==='products'){
        const p=item as Product;
        if(!p.code.trim())return 'Informe o código do produto.';
        if(data.products.some(x=>x.id!==p.id&&normalizeSearch(x.code)===normalizeSearch(p.code)))return 'Já existe um produto com esse código.';
      }
      if(collection==='operators'){
        const o=item as Operator;
        if(!o.registration.trim())return 'Informe a matrícula.';
        if(data.operators.some(x=>x.id!==o.id&&normalizeSearch(x.registration)===normalizeSearch(o.registration)))return 'Já existe um operador com essa matrícula.';
        return validateCatalogLink(data,'sectors',o.sectorId,(previous as Operator|undefined)?.sectorId,true);
      }
      return null;
    }
  }
}
export function deletionError(data:IndustrialData,collection:Collection,id:string):string|null{
  if(collection==='machines'&&data.downtimes.some(d=>d.machineId===id))return 'Esta máquina possui paradas registradas.';
  if(collection==='machines'&&data.periods.some(p=>p.machineId===id))return 'Esta máquina possui períodos de produção apurados.';
  if(collection==='machines'&&(data.orders.some(o=>o.machineId===id)||data.maintenance.some(m=>m.machineId===id)))return 'Esta máquina possui ordens ou manutenções vinculadas.';
  if(collection==='orders'){
    const o=data.orders.find(o=>o.id===id);
    if(data.entries.some(e=>e.orderId===id))return 'Esta ordem possui apontamentos vinculados.';
    if(o&&o.status!=='Planejada')return 'Somente ordens planejadas sem apontamentos podem ser excluídas.';
  }
  if(collection==='entries'){
    const e=data.entries.find(e=>e.id===id);
    if(e&&data.orders.find(o=>o.id===e.orderId)?.status!=='Em produção')return 'Apontamentos de ordens que não estão em produção não podem ser excluídos.';
  }
  if(collection==='maintenance'&&data.maintenance.find(m=>m.id===id)?.status==='Em execução')return 'Conclua a manutenção antes de excluí-la.';
  if(collection==='sectors'&&catalogUsage(data,'sectors',id))return 'Este setor possui máquinas ou operadores vinculados. Inative-o ou remova os vínculos antes de excluir.';
  if(collection==='products'&&catalogUsage(data,'products',id))return 'Este produto possui ordens vinculadas. Inative-o em vez de excluir.';
  if(collection==='operators'&&catalogUsage(data,'operators',id))return 'Este operador possui apontamentos vinculados. Inative-o em vez de excluir.';
  return null;
}

/** Prazo vencido considera a data local; uma ordem concluída não gera alerta. */
export function orderDeadline(order: Order, today = day(), tomorrow = day(1)): 'Atrasada'|'Vence hoje'|'Vence amanhã'|'No prazo'|'Concluída'|'Cancelada' {
  if(order.status==='Concluída'||order.status==='Cancelada')return order.status;
  if(order.due<today)return 'Atrasada';
  if(order.due===today)return 'Vence hoje';
  if(order.due===tomorrow)return 'Vence amanhã';
  return 'No prazo';
}
export function orderMetrics(order: Order, entries: Entry[]){
  const summary=totals(entries.filter(e=>e.orderId===order.id));
  return {...summary,remaining:Math.max(0,order.target-summary.good),progress:progress(order,entries)};
}
export function maintenanceOverdue(m: Maintenance, today=day()){return m.status!=='Concluída'&&m.date<today;}
export function normalizeSearch(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
export function csvText(headers:string[],rows:(string|number)[][]):string {
  const cell=(v:string|number)=>{
    let value=String(v);
    // Mitigate spreadsheet formula injection for user-entered text.
    if(typeof v==='string'&&/^[\s]*[=+@-]|^[\t\r\n]/.test(value))value="'"+value;
    return '"'+value.replace(/"/g,'""')+'"';
  };
  return '\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(';')).join('\r\n');
}

export type NewDowntime=Pick<Downtime,'machineId'|'reason'|'kind'|'description'>;
export function startDowntime(data:IndustrialData,input:NewDowntime,timestamp=new Date().toISOString()):{data:IndustrialData;error:string|null}{
  const fail=(error:string)=>({data,error});
  if(!data.machines.some(m=>m.id===input.machineId))return fail('Selecione uma máquina existente.');
  if(!STOP_REASONS.includes(input.reason)||!['Planejada','Não planejada'].includes(input.kind)||!input.description.trim())return fail('Informe a classificação e a descrição da parada.');
  if(!Number.isFinite(Date.parse(timestamp)))return fail('Horário inválido.');
  const machineStops=data.downtimes.filter(d=>d.machineId===input.machineId);
  if(machineStops.some(d=>!d.endedAt))return fail('Já existe uma parada aberta nesta máquina.');
  if(machineStops.some(d=>Date.parse(d.endedAt!)>Date.parse(timestamp)))return fail('Horário anterior ao encerramento de uma parada.');
  const active=activeOrdersFor(data,input.machineId);
  if(active.length>1)return fail('Resolva o conflito entre ordens ativas antes de registrar a parada.');
  const id='PD-'+String(Math.max(0,...data.downtimes.map(d=>Number(d.id.split('-')[1])||0))+1).padStart(3,'0');
  let next=data;
  if(active.length){
    const result=transitionOrder(data,active[0].id,'pause',id+' · '+input.reason+' — '+input.description.trim(),timestamp);
    if(result.error)return result;
    next=result.data;
  }
  const record:Downtime={...input,description:input.description.trim(),id,orderId:active[0]?.id??null,startedAt:timestamp,endedAt:null};
  return {data:{...next,downtimes:[record,...next.downtimes]},error:null};
}
export function endDowntime(data:IndustrialData,id:string,timestamp=new Date().toISOString()):{data:IndustrialData;error:string|null}{
  const record=data.downtimes.find(d=>d.id===id);
  if(!record||record.endedAt)return {data,error:'Parada não encontrada ou já encerrada.'};
  if(!Number.isFinite(Date.parse(timestamp))||Date.parse(timestamp)<Date.parse(record.startedAt))return {data,error:'Horário de encerramento inválido.'};
  return {data:{...data,downtimes:data.downtimes.map(d=>d.id===id?{...d,endedAt:timestamp}:d),orders:data.orders.map(o=>o.id===record.orderId?appendEvent(o,'Parada encerrada',id+' · '+record.reason+'. Retomada não automática.',timestamp):o)},error:null};
}
export function downtimeSeconds(d:Downtime,now=Date.now()){return Math.max(0,Math.floor((Date.parse(d.endedAt??new Date(now).toISOString())-Date.parse(d.startedAt))/1000));}
export function durationLabel(seconds:number){return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');}
export function qualityBreakdown(entries:Entry[]){
  const counts=new Map<ScrapCategory,number>();
  for(const e of entries)if(e.scrap>0){const c=e.scrapCategory||'Não classificado';counts.set(c,(counts.get(c)??0)+e.scrap);}
  const total=totals(entries).scrap;let cumulative=0;
  return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR')).map(([category,count])=>({category,count,share:count/total*100,cumulative:(cumulative+=count)/total*100}));
}

/** A shift date always identifies the calendar date on which that shift starts. */
export function shiftWindow(date:string,shift:Shift):{startAt:string;endAt:string}|null{
  if(!validDate(date)||!SHIFTS.includes(shift))return null;
  const starts=['06:00','14:00','22:00'],ends=['14:00','22:00','06:00'],i=SHIFTS.indexOf(shift);
  const start=new Date(date+'T'+starts[i]+':00');
  const end=new Date((i===2?day(1,start):date)+'T'+ends[i]+':00');
  if(!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)return null;
  return {startAt:start.toISOString(),endAt:end.toISOString()};
}
export function periodId(machineId:string,date:string,shift:Shift){return machineId+'|'+date+'|'+shift;}
export function validatePeriod(data:IndustrialData,p:ProductionPeriod,now=Date.now()):string|null{
  if(!data.machines.some(m=>m.id===p.machineId))return 'Selecione uma máquina existente.';
  const window=shiftWindow(p.date,p.shift),start=Date.parse(p.startAt),end=Date.parse(p.endAt);
  if(!window||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return 'Informe um período válido.';
  if(start<Date.parse(window.startAt)||end>Date.parse(window.endAt))return 'O intervalo planejado deve estar dentro do turno selecionado.';
  if(Date.parse(window.endAt)>now)return 'Só é possível apurar um turno já encerrado.';
  if(!Number.isFinite(p.idealRate)||p.idealRate<=0)return 'Informe uma capacidade ideal positiva.';
  if(p.id!==periodId(p.machineId,p.date,p.shift))return 'Identificador de período inválido.';
  if(data.periods.some(q=>q.id!==p.id&&q.machineId===p.machineId&&Date.parse(q.startAt)<end&&Date.parse(q.endAt)>start))return 'Já existe um período sobreposto nesta máquina.';
  return null;
}
type Interval={start:number;end:number};
/** Union of clipped downtime intervals avoids counting the same minute twice. */
export function unionMinutes(intervals:Interval[]):number{
  const sorted=intervals.filter(i=>Number.isFinite(i.start)&&Number.isFinite(i.end)&&i.end>i.start).sort((a,b)=>a.start-b.start);
  if(!sorted.length)return 0;
  let total=0,{start,end}=sorted[0];
  for(const i of sorted.slice(1)){if(i.start>end){total+=end-start;start=i.start;end=i.end;}else{end=Math.max(end,i.end);}}
  return (total+end-start)/60000;
}
export function periodMetrics(data:IndustrialData,p:ProductionPeriod,now=Date.now()){
  const start=Date.parse(p.startAt),end=Date.parse(p.endAt),planned=(end-start)/60000;
  const machineOrders=new Set(data.orders.filter(o=>o.machineId===p.machineId).map(o=>o.id));
  const output=totals(data.entries.filter(e=>machineOrders.has(e.orderId)&&e.date===p.date&&e.shift===p.shift));
  const related=data.downtimes.filter(d=>d.machineId===p.machineId&&Date.parse(d.startedAt)<end&&Date.parse(d.endedAt??new Date(now).toISOString())>start);
  const downtime=unionMinutes(related.map(d=>({start:Math.max(start,Date.parse(d.startedAt)),end:Math.min(end,Date.parse(d.endedAt??new Date(now).toISOString()))})));
  const runtime=Math.max(0,planned-downtime),idealTotal=output.produced*60/p.idealRate,idealGood=output.good*60/p.idealRate;
  const availability=planned>0?runtime/planned*100:null;
  const performance=runtime>0?idealTotal/runtime*100:null;
  const failures=data.downtimes.filter(d=>d.machineId===p.machineId&&['Falha mecânica','Falha elétrica'].includes(d.reason)&&d.kind==='Não planejada'&&Date.parse(d.startedAt)>=start&&Date.parse(d.startedAt)<end);
  const repairs=failures.filter(d=>d.endedAt&&Date.parse(d.endedAt)>=Date.parse(d.startedAt)).map(d=>(Date.parse(d.endedAt!)-Date.parse(d.startedAt))/60000);
  const invalid=validatePeriod(data,p,now);
  const issue=invalid??(related.some(d=>!d.endedAt)?'Parada em aberto no intervalo.':idealTotal>runtime+1e-8?'Produção acima da capacidade ideal do intervalo. Revise os dados.':null);
  // Zero pieces with confirmed coverage yields zero OEE, even if quality is undefined.
  const oee=issue?null:idealGood/planned*100;
  return {period:p,...output,planned,downtime,runtime,idealTotal,idealGood,availability,performance,oee,issue,failureCount:failures.length,repairCount:repairs.length,repairMinutes:repairs.reduce((a,b)=>a+b,0),mtbf:failures.length?runtime/failures.length:null,mttr:repairs.length?repairs.reduce((a,b)=>a+b,0)/repairs.length:null};
}
export type PeriodMetrics=ReturnType<typeof periodMetrics>;
/** Time-weighted rollup, not an average of percentages or heterogeneous piece counts. */
export function summarizePeriods(rows:PeriodMetrics[]){
  const valid=rows.filter(r=>r.oee!==null);
  const sum=(key:'planned'|'downtime'|'runtime'|'idealTotal'|'idealGood'|'produced'|'good'|'scrap'|'failureCount'|'repairCount'|'repairMinutes')=>valid.reduce((n,r)=>n+r[key],0);
  const planned=sum('planned'),runtime=sum('runtime'),idealTotal=sum('idealTotal'),idealGood=sum('idealGood'),failures=sum('failureCount'),repairs=sum('repairCount');
  return {count:valid.length,excluded:rows.length-valid.length,planned,runtime,downtime:sum('downtime'),produced:sum('produced'),good:sum('good'),scrap:sum('scrap'),availability:planned?runtime/planned*100:null,performance:runtime?idealTotal/runtime*100:null,quality:idealTotal?idealGood/idealTotal*100:null,oee:planned?idealGood/planned*100:null,failures,repairs,mtbf:failures?runtime/failures:null,mttr:repairs?sum('repairMinutes')/repairs:null};
}
