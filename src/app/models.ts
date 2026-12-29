export type MachineStatus = 'Operando' | 'Parada' | 'Manutenção';
export type OrderStatus = 'Planejada' | 'Em produção' | 'Concluída';
export type MaintenanceStatus = 'Agendada' | 'Em execução' | 'Concluída';
export interface Machine { id: string; name: string; sectorId: string; status: MachineStatus; capacity: number }
export interface Order { id: string; productId: string; machineId: string; target: number; due: string; priority: 'Normal'|'Alta'|'Urgente'; status: OrderStatus }
export interface Entry { id: string; orderId: string; date: string; shift: string; operatorId: string; good: number; scrap: number; reason: string }
export interface Maintenance { id: string; machineId: string; type: 'Preventiva'|'Corretiva'; date: string; responsible: string; description: string; status: MaintenanceStatus }
export type CatalogStatus = 'Ativo'|'Inativo';
export interface Sector {id:string; name:string; description:string; status:CatalogStatus}
export interface Product {id:string; code:string; name:string; description:string; status:CatalogStatus}
export interface Operator {id:string; registration:string; name:string; sectorId:string; status:CatalogStatus}
export interface IndustrialData { machines: Machine[]; orders: Order[]; entries: Entry[]; maintenance: Maintenance[]; sectors:Sector[]; products:Product[]; operators:Operator[] }
export type Collection = keyof IndustrialData;
export type CatalogCollection = 'sectors'|'products'|'operators';
export type RecordData = Machine | Order | Entry | Maintenance | Sector | Product | Operator;
type LegacyMachine=Omit<Machine,'sectorId'>&{sector:string};
type LegacyOrder=Omit<Order,'productId'>&{product:string};
type LegacyEntry=Omit<Entry,'operatorId'>&{operator:string};
export interface LegacyData {machines:LegacyMachine[];orders:LegacyOrder[];entries:LegacyEntry[];maintenance:Maintenance[]}
export function day(offset = 0, base = new Date()): string {
  const d = new Date(base); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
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
  const orders=old.orders.map(({product:name,...o})=>({...o,productId:product(name)}));
  const entries=old.entries.map(({operator:name,...e})=>({...e,operatorId:operator(name)}));
  return {machines,orders,entries,maintenance:old.maintenance.map(m=>({...m})),sectors,products,operators};
}
export function makeSeed():IndustrialData {
  const data=migrateLegacy(makeLegacySeed());
  // Only the sample catalog receives illustrative descriptions and assignments.
  const descriptions:Record<string,string>={'Usinagem':'Tornos CNC e centros de usinagem','Estamparia':'Prensas e conformação de peças','Acabamento':'Retífica e acabamento final'};
  data.sectors=data.sectors.map(s=>({...s,description:descriptions[s.name]??''}));
  data.operators=data.operators.map(o=>({...o,sectorId:data.sectors.find(s=>s.name===(o.name==='Bruno Alves'?'Estamparia':'Usinagem'))?.id??''}));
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
export function validateRecord(data:IndustrialData,collection:Collection,record:RecordData):string|null{
  const previous=data[collection].find(r=>r.id===record.id);
  switch(collection){
    case 'machines':return validateCatalogLink(data,'sectors',(record as Machine).sectorId,(previous as Machine|undefined)?.sectorId);
    case 'orders':{
      const o=record as Order;
      if(!data.machines.some(m=>m.id===o.machineId))return 'Selecione uma máquina existente.';
      return validateCatalogLink(data,'products',o.productId,(previous as Order|undefined)?.productId);
    }
    case 'entries':{
      const e=record as Entry;
      if(!data.orders.some(o=>o.id===e.orderId))return 'Selecione uma ordem existente.';
      return validateCatalogLink(data,'operators',e.operatorId,(previous as Entry|undefined)?.operatorId);
    }
    case 'maintenance':return data.machines.some(m=>m.id===(record as Maintenance).machineId)?null:'Selecione uma máquina existente.';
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
  if(collection==='machines'&&(data.orders.some(o=>o.machineId===id)||data.maintenance.some(m=>m.machineId===id)))return 'Esta máquina possui ordens ou manutenções vinculadas.';
  if(collection==='orders'&&data.entries.some(e=>e.orderId===id))return 'Esta ordem possui apontamentos vinculados.';
  if(collection==='sectors'&&catalogUsage(data,'sectors',id))return 'Este setor possui máquinas ou operadores vinculados. Inative-o ou remova os vínculos antes de excluir.';
  if(collection==='products'&&catalogUsage(data,'products',id))return 'Este produto possui ordens vinculadas. Inative-o em vez de excluir.';
  if(collection==='operators'&&catalogUsage(data,'operators',id))return 'Este operador possui apontamentos vinculados. Inative-o em vez de excluir.';
  return null;
}

/** Prazo vencido considera a data local; uma ordem concluída não gera alerta. */
export function orderDeadline(order: Order, today = day(), tomorrow = day(1)): 'Atrasada'|'Vence hoje'|'Vence amanhã'|'No prazo'|'Concluída' {
  if(order.status==='Concluída')return 'Concluída';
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
