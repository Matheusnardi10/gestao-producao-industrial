import { test } from 'node:test';
import assert from 'node:assert/strict';
import { day, totals, progress, makeSeed } from '../src/app/models.ts';
test('datas locais atravessam mês e ano',()=>{
  assert.equal(day(1,new Date(2025,11,31,12)),'2026-01-01');
  assert.equal(day(-1,new Date(2024,2,1,12)),'2024-02-29');
});
test('sem apontamentos não há percentual de qualidade',()=>{
  assert.deepEqual(totals([]),{good:0,scrap:0,produced:0,quality:null});
});
test('totais e qualidade usam aprovadas e refugos',()=>{
  const entries=makeSeed().entries.slice(0,2).map((e,i)=>({...e,good:i?30:60,scrap:i?4:6}));
  assert.deepEqual(totals(entries),{good:90,scrap:10,produced:100,quality:90});
});
test('progresso da ordem usa somente peças aprovadas vinculadas',()=>{
  const seed=makeSeed();const order={...seed.orders[0],target:100};
  const e={...seed.entries[0],orderId:order.id,good:50,scrap:20};
  assert.equal(progress(order,[e,{...e,orderId:'OUTRA',good:90}]),50);
});
test('dados fictícios referenciam registros existentes e IDs são únicos',()=>{
  const seed=makeSeed();
  for(const rows of Object.values(seed))assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  for(const o of seed.orders)assert.ok(seed.machines.some(m=>m.id===o.machineId));
  for(const e of seed.entries)assert.ok(seed.orders.some(o=>o.id===e.orderId));
  for(const m of seed.maintenance)assert.ok(seed.machines.some(x=>x.id===m.machineId));
});
test('apontamentos de exemplo estão dentro dos últimos sete dias',()=>{
  assert.ok(makeSeed().entries.every(e=>e.date>=day(-6)&&e.date<=day()));
});

import { orderDeadline, orderMetrics, maintenanceOverdue, normalizeSearch, csvText } from '../src/app/models.ts';
test('ordens por prazo distinguem atraso, hoje, amanhã e concluída',()=>{
  const order=makeSeed().orders[0],today='2026-12-29',tomorrow='2026-12-30';
  const classify=(due:string)=>orderDeadline({...order,due},today,tomorrow);
  assert.equal(classify('2026-12-28'),'Atrasada');
  assert.equal(classify(today),'Vence hoje');
  assert.equal(classify(tomorrow),'Vence amanhã');
  assert.equal(classify('2026-12-31'),'No prazo');
  assert.equal(orderDeadline({...order,status:'Concluída',due:'2026-12-01'},today,tomorrow),'Concluída');
});
test('detalhe da ordem calcula saldo sem ficar negativo',()=>{
  const seed=makeSeed(),order={...seed.orders[0],target:100};
  const entries=[{...seed.entries[0],orderId:order.id,good:120,scrap:5},{...seed.entries[1],orderId:'OUTRA',good:50,scrap:6}];
  const stats=orderMetrics(order,entries);
  assert.equal(stats.remaining,0);assert.equal(stats.progress,120);assert.equal(stats.good,120);assert.equal(stats.scrap,5);
});
test('ordem sem produção tem qualidade indisponível e saldo igual à meta',()=>{
  const o=makeSeed().orders[0];const stats=orderMetrics(o,[]);
  assert.equal(stats.quality,null);assert.equal(stats.remaining,o.target);assert.equal(stats.progress,0);
});
test('manutenção concluída não é sinalizada como atrasada',()=>{
  const m=makeSeed().maintenance[0];
  assert.equal(maintenanceOverdue({...m,date:'2026-12-28'},'2026-12-29'),true);
  assert.equal(maintenanceOverdue({...m,date:'2026-12-29'},'2026-12-29'),false);
  assert.equal(maintenanceOverdue({...m,date:'2026-12-28',status:'Concluída'},'2026-12-29'),false);
});
test('busca normaliza caixa, acentos e espaços externos',()=>{
  assert.equal(normalizeSearch('  Usinágem  '),'usinagem');
});
test('CSV contém BOM, delimitador, aspas escapadas e proteção de fórmulas',()=>{
  const csv=csvText(['Nome','Valor'],[['A;"B"',10],['=1+1',3],['  @teste',4]]);
  assert.equal(csv,'\uFEFF"Nome";"Valor"\r\n"A;""B""";"10"\r\n"\'=1+1";"3"\r\n"\'  @teste";"4"');
});

import { makeLegacySeed, migrateLegacy, referenceName, validateRecord, deletionError, catalogUsage, validateCatalogLink } from '../src/app/models.ts';
test('migração transforma textos em vínculos e mantém todos os registros operacionais',()=>{
 const old=makeLegacySeed(), snapshot=JSON.stringify(old),data=migrateLegacy(old);
 assert.equal(JSON.stringify(old),snapshot);
 assert.deepEqual(data.machines.map(m=>m.id),old.machines.map(m=>m.id));
 assert.deepEqual(data.orders.map(o=>o.id),old.orders.map(o=>o.id));
 assert.deepEqual(data.entries.map(e=>e.id),old.entries.map(e=>e.id));
 assert.deepEqual(data.maintenance,old.maintenance);
 assert.deepEqual(totals(data.entries),{good:old.entries.reduce((sum,e)=>sum+e.good,0),scrap:old.entries.reduce((sum,e)=>sum+e.scrap,0),produced:old.entries.reduce((sum,e)=>sum+e.good+e.scrap,0),quality:old.entries.reduce((sum,e)=>sum+e.good,0)/old.entries.reduce((sum,e)=>sum+e.good+e.scrap,0)*100});
 data.machines.forEach((m,i)=>assert.equal(referenceName(data,'sectors',m.sectorId),old.machines[i].sector));
 data.orders.forEach((o,i)=>assert.equal(referenceName(data,'products',o.productId),old.orders[i].product));
 data.entries.forEach((e,i)=>assert.equal(referenceName(data,'operators',e.operatorId),old.entries[i].operator));
});
test('migração importa nomes personalizados sem atribuir setor de operador por suposição',()=>{
 const old=makeLegacySeed();old.orders[0].product='Peça especial';old.entries[0].operator='Pessoa personalizada';
 const d=migrateLegacy(old);
 assert.equal(referenceName(d,'products',d.orders[0].productId),'Peça especial');
 assert.equal(referenceName(d,'operators',d.entries[0].operatorId),'Pessoa personalizada');
 assert.equal(d.operators.find(o=>o.name==='Pessoa personalizada')?.sectorId,'');
});
test('mesmo texto de setor, produto e operador gera vínculo compartilhado',()=>{
 const d=migrateLegacy(makeLegacySeed());
 assert.equal(d.sectors.length,3);assert.equal(d.products.length,5);assert.equal(d.operators.length,3);
 assert.equal(d.machines[0].sectorId,d.machines[1].sectorId);
 assert.equal(d.entries[0].operatorId,d.entries[3].operatorId);
});
test('referências inexistentes não são aceitas',()=>{
 const d=makeSeed();
 assert.ok(validateRecord(d,'machines',{...d.machines[0],sectorId:'inválido'}));
 assert.ok(validateRecord(d,'orders',{...d.orders[0],productId:'inválido'}));
 assert.ok(validateRecord(d,'entries',{...d.entries[0],operatorId:'inválido'}));
 assert.ok(validateRecord(d,'maintenance',{...d.maintenance[0],machineId:'inválido'}));
});
test('cadastro inativo mantém vínculo existente mas bloqueia novos vínculos',()=>{
 const d=makeSeed(),p=d.products[0];p.status='Inativo';
 const o=d.orders.find(o=>o.productId===p.id)!;
 assert.equal(validateRecord(d,'orders',{...o,target:2000}),null);
 assert.ok(validateRecord(d,'orders',{...o,id:'OP-9999'}));
 assert.ok(validateCatalogLink(d,'products',p.id));
 assert.equal(validateCatalogLink(d,'products',p.id,p.id),null);
});
test('catálogo vinculado não pode ser excluído; cadastro novo sem uso pode',()=>{
 const d=makeSeed();
 assert.ok(deletionError(d,'sectors',d.sectors[0].id));
 assert.ok(deletionError(d,'products',d.products[0].id));
 assert.ok(deletionError(d,'operators',d.operators[0].id));
 assert.ok(catalogUsage(d,'products',d.products[0].id)>0);
 assert.equal(deletionError(d,'products','PR-999'),null);
});
test('código, matrícula e setor duplicados não são aceitos',()=>{
 const d=makeSeed();
 assert.ok(validateRecord(d,'sectors',{...d.sectors[0],id:'ST-999',name:'  usinagem  '}));
 assert.ok(validateRecord(d,'products',{...d.products[0],id:'PR-999',code:d.products[0].code.toLowerCase()}));
 assert.ok(validateRecord(d,'operators',{...d.operators[0],id:'OPR-999',registration:d.operators[0].registration.toLowerCase()}));
 assert.equal(validateRecord(d,'products',{...d.products[0],name:'Novo nome'}),null);
});
test('renomear cadastro não muda IDs, referências ou cálculos',()=>{
 const d=makeSeed(),o=d.orders[0],p=d.products.find(p=>p.id===o.productId)!;
 const prev=progress(o,d.entries);p.name='Produto revisado';
 assert.equal(referenceName(d,'products',o.productId),'Produto revisado');
 assert.equal(progress(o,d.entries),prev);
});

import { machineAvailability, transitionOrder, transitionError, entryError, migrateProduction, appendEvent, validDate, isOpen, type Order, type Entry } from '../src/app/models.ts';
const fixture=()=>{
 const data=makeSeed(),machine=data.machines.find(m=>m.id==='M-006')!,product=data.products[0],operator=data.operators[0];
 const order:Order={id:'OP-9999',productId:product.id,machineId:machine.id,target:100,due:day(1),status:'Planejada',priority:'Normal',history:[]};
 data.orders.push(order);
 const entry:Entry={id:'AP-9999',orderId:order.id,operatorId:operator.id,date:day(),shift:'1º turno',good:30,scrap:2,reason:'Teste',scrapCategory:'Outros'};
 return {data,order,entry,machine};
};
test('máquina disponível, ocupada e indisponível são distinguidas',()=>{
 const d=makeSeed();
 assert.equal(machineAvailability(d,'M-006'),'Disponível');
 assert.equal(machineAvailability(d,'M-001'),'Em uso');
 assert.equal(machineAvailability(d,'M-001','OP-1001'),'Disponível');
 assert.equal(machineAvailability(d,'M-003'),'Indisponível');
 assert.equal(machineAvailability(d,'M-005'),'Indisponível');
});
test('nova ordem deve ser planejada e não pode trocar a situação pelo CRUD',()=>{
 const {data,order}=fixture();
 assert.match(validateRecord(data,'orders',{...order,id:'OP-9998',status:'Em produção'})??'',/planejada/);
 assert.match(validateRecord(data,'orders',{...order,status:'Concluída'})??'',/ações do fluxo/);
});
test('fluxo iniciar, pausar com motivo, retomar e concluir com meta',()=>{
 const {data,order,entry}=fixture();
 let result=transitionOrder(data,order.id,'start');assert.equal(result.error,null);
 assert.equal(result.data.orders.find(o=>o.id===order.id)?.status,'Em produção');
 assert.equal(machineAvailability(result.data,order.machineId),'Em uso');
 assert.equal(data.orders.find(o=>o.id===order.id)?.status,'Planejada');
 assert.ok(transitionOrder(result.data,order.id,'pause',' ').error);
 result=transitionOrder(result.data,order.id,'pause','Troca de ferramenta');assert.equal(result.error,null);
 assert.equal(machineAvailability(result.data,order.machineId),'Disponível');
 result=transitionOrder(result.data,order.id,'resume');assert.equal(result.error,null);
 assert.ok(transitionOrder(result.data,order.id,'finish').error);
 result.data.entries.push({...entry,good:100});
 result=transitionOrder(result.data,order.id,'finish');assert.equal(result.error,null);
 const o=result.data.orders.find(o=>o.id===order.id)!;
 assert.equal(o.status,'Concluída');assert.equal(machineAvailability(result.data,o.machineId),'Disponível');
 assert.deepEqual(o.history.map(h=>h.type),['Iniciada','Pausada','Retomada','Concluída']);
 assert.equal(o.history[1].detail,'Motivo: Troca de ferramenta');
 assert.equal(new Set(o.history.map(h=>h.id)).size,4);
 assert.ok(transitionOrder(result.data,order.id,'resume').error);
});
test('ordem não inicia em máquina ocupada, parada ou em manutenção',()=>{
 const {data,order}=fixture();
 for(const machineId of ['M-001','M-003','M-005'])assert.ok(transitionError(data,{...order,machineId},'start'));
 const m=data.machines.find(m=>m.id===order.machineId)!;
 data.maintenance.push({...data.maintenance[0],id:'MT-999',machineId:m.id,status:'Em execução'});
 assert.equal(machineAvailability(data,m.id),'Indisponível');
 assert.ok(transitionError(data,order,'start'));
});
test('pausa libera máquina; outra ordem em produção impede retomada',()=>{
 const {data,order}=fixture();let d=transitionOrder(data,order.id,'start').data;
 d=transitionOrder(d,order.id,'pause','Setup').data;d.orders.push({...order,id:'OP-9998'});
 d=transitionOrder(d,'OP-9998','start').data;
 assert.ok(transitionOrder(d,order.id,'resume').error);
});
test('cancelamento exige motivo e preserva apontamentos sem liberar alterações',()=>{
 const {data,order,entry}=fixture();const d=transitionOrder(data,order.id,'start').data;d.entries.push(entry);
 assert.ok(transitionOrder(d,order.id,'cancel').error);
 const res=transitionOrder(d,order.id,'cancel','Pedido cancelado');assert.equal(res.error,null);
 const o=res.data.orders.find(o=>o.id===order.id)!;
 assert.equal(o.status,'Cancelada');assert.equal(isOpen(o.status),false);assert.equal(orderDeadline(o),'Cancelada');
 assert.ok(res.data.entries.some(e=>e.id===entry.id));assert.ok(entryError(res.data,entry,entry));assert.ok(deletionError(res.data,'entries',entry.id));assert.ok(deletionError(res.data,'orders',order.id));
});
test('apontamento só é aceito durante produção',()=>{
 const {data,order,entry}=fixture();assert.ok(entryError(data,entry));
 const d=transitionOrder(data,order.id,'start').data;assert.equal(entryError(d,entry),null);
 assert.ok(entryError(transitionOrder(d,order.id,'pause','Pausa').data,entry));
});
test('apontamento não excede saldo, e alteração considera apenas diferença líquida',()=>{
 const {data,order,entry}=fixture(),d=transitionOrder(data,order.id,'start').data;
 d.entries.push(entry);
 assert.ok(entryError(d,{...entry,id:'AP-9998',good:71}));
 assert.equal(entryError(d,{...entry,id:'AP-9998',good:70}),null);
 assert.equal(entryError(d,{...entry,good:100},entry),null);
 assert.ok(entryError(d,{...entry,good:101},entry));
 assert.ok(entryError(d,{...entry,orderId:'OP-1001'},entry));
});
test('datas inválidas, futuras, anteriores ao início e quantidades inválidas são rejeitadas',()=>{
 const {data,order,entry}=fixture(),d=transitionOrder(data,order.id,'start').data;
 assert.equal(validDate('2024-02-29'),true);assert.equal(validDate('2025-02-29'),false);
 for(const e of [{...entry,date:'2025-02-31'},{...entry,date:day(1)},{...entry,date:day(-1)},{...entry,good:-1},{...entry,good:0,scrap:0},{...entry,good:1.5},{...entry,reason:''}])assert.ok(entryError(d,e));
});
test('equipamento não pode ficar indisponível nem entrar em manutenção com ordem ativa',()=>{
 const {data,order,machine}=fixture(),d=transitionOrder(data,order.id,'start').data;
 assert.ok(validateRecord(d,'machines',{...machine,status:'Parada'}));
 assert.ok(validateRecord(d,'maintenance',{...data.maintenance[0],id:'MT-999',machineId:machine.id,status:'Em execução'}));
 const paused=transitionOrder(d,order.id,'pause','Manutenção').data;
 assert.equal(validateRecord(paused,'machines',{...machine,status:'Parada'}),null);
 assert.equal(validateRecord(paused,'maintenance',{...data.maintenance[0],id:'MT-999',machineId:machine.id,status:'Em execução'}),null);
});
test('ordem em produção não troca produto/máquina e meta não fica abaixo do realizado',()=>{
 const {data,order,entry}=fixture(),d=transitionOrder(data,order.id,'start').data;
 d.entries.push(entry);const o=d.orders.find(x=>x.id===order.id)!;
 assert.ok(validateRecord(d,'orders',{...o,productId:d.products[1].id}));
 assert.ok(validateRecord(d,'orders',{...o,machineId:'M-001'}));
 assert.ok(validateRecord(d,'orders',{...o,target:29}));
 assert.equal(validateRecord(d,'orders',{...o,target:120}),null);
});
test('migração de ordens não inventa horários anteriores e é idempotente',()=>{
 const d=makeSeed(),ts='2026-12-29T14:00:00.000Z';
 const old={...d,orders:d.orders.map(({history,...o})=>o)};
 const actual=migrateProduction(old,ts);
 assert.equal(actual.orders.length,d.orders.length);
 for(const o of actual.orders){assert.equal(o.history.length,1);assert.equal(o.history[0].type,'Importada');assert.equal(o.history[0].timestamp,ts);}
 assert.deepEqual(migrateProduction(actual,'2027-01-01T00:00:00.000Z'),actual);
 assert.equal(appendEvent(actual.orders[0],'Ordem editada','Meta revisada',ts).history.length,2);
});

import { startDowntime, endDowntime, downtimeSeconds, durationLabel, qualityBreakdown, type NewDowntime } from '../src/app/models.ts';
const stopInput:NewDowntime={machineId:'M-001',reason:'Falha mecânica',kind:'Não planejada',description:'Rolamento'};
const stopStart=()=>new Date().toISOString();
test('parada pausa ordem ativa atomicamente e impede retomada',()=>{
 const initial=makeSeed(),snapshot=JSON.stringify(initial),timestamp=stopStart();
 const result=startDowntime(initial,stopInput,timestamp);
 assert.equal(result.error,null);assert.equal(JSON.stringify(initial),snapshot);
 const d=result.data.downtimes[0],o=result.data.orders.find(o=>o.id===d.orderId)!;
 assert.equal(d.orderId,'OP-1001');assert.equal(o.status,'Pausada');assert.match(o.history.at(-1)!.detail,/PD-/);
 assert.equal(machineAvailability(result.data,'M-001'),'Indisponível');
 assert.ok(transitionError(result.data,o,'resume'));
 assert.ok(entryError(result.data,result.data.entries.find(e=>e.orderId===o.id)!));
});
test('não permite paradas duplicadas ou classificação inválida',()=>{
 const initial=makeSeed(),r=startDowntime(initial,stopInput,stopStart());
 assert.ok(startDowntime(r.data,stopInput,stopStart()).error);
 assert.ok(startDowntime(initial,{...stopInput,machineId:'inexistente'}).error);
 assert.ok(startDowntime(initial,{...stopInput,description:'  '}).error);
});
test('encerramento calcula duração e deixa retomada manual',()=>{
 const t=stopStart(),r=startDowntime(makeSeed(),stopInput,t),id=r.data.downtimes[0].id;
 const finish=new Date(Date.parse(t)+125000).toISOString();
 const closed=endDowntime(r.data,id,finish);
 assert.equal(closed.error,null);assert.equal(downtimeSeconds(closed.data.downtimes[0]),125);
 assert.equal(durationLabel(125),'00:02:05');assert.equal(durationLabel(90000),'25:00:00');
 const o=closed.data.orders.find(o=>o.id==='OP-1001')!;
 assert.equal(o.status,'Pausada');assert.equal(o.history.at(-1)!.type,'Parada encerrada');
 assert.equal(machineAvailability(closed.data,'M-001'),'Disponível');
 assert.equal(transitionOrder(closed.data,o.id,'resume').error,null);
 assert.ok(endDowntime(closed.data,id,finish).error);
 assert.ok(endDowntime(r.data,id,new Date(Date.parse(t)-1000).toISOString()).error);
 assert.ok(startDowntime(closed.data,stopInput,t).error);
});
test('parada em máquina sem ordem não inventa vínculo nem altera status físico',()=>{
 const r=startDowntime(makeSeed(),{...stopInput,machineId:'M-005'},stopStart());
 assert.equal(r.error,null);assert.equal(r.data.downtimes[0].orderId,null);
 const closed=endDowntime(r.data,r.data.downtimes[0].id,stopStart());
 assert.equal(machineAvailability(closed.data,'M-005'),'Indisponível');
 assert.equal(closed.data.machines.find(m=>m.id==='M-005')!.status,'Parada');
});
test('parada preserva referência e conflito legado não muda dados',()=>{
 const initial=makeSeed(),r=startDowntime(initial,stopInput,stopStart());
 assert.match(deletionError(r.data,'machines','M-001')!,/paradas/);
 const conflict={...initial,orders:[...initial.orders,{...initial.orders[0],id:'OP-X'}]};
 assert.equal(startDowntime(conflict,stopInput).data,conflict);
});
test('refugo legado desconhecido mantém motivo e recebe classificação não classificada',()=>{
 const initial=makeSeed();const {downtimes,...old}=initial;
 const migrated=migrateProduction({...old,entries:[{...old.entries[0],reason:'Texto livre',scrapCategory:undefined}]});
 assert.equal(migrated.entries[0].reason,'Texto livre');assert.equal(migrated.entries[0].scrapCategory,'Não classificado');
 assert.deepEqual(migrated.downtimes,[]);
});
test('refugo novo exige categoria e preserva cálculo de qualidade',()=>{
 const initial=makeSeed(),e={...initial.entries[0],id:'AP-X',good:1,scrap:2,scrapCategory:undefined};
 assert.match(entryError(initial,e)!,/classificação/);
 assert.equal(entryError(initial,{...e,scrapCategory:'Outros'}),null);
 const rows=qualityBreakdown([{...e,scrap:8,scrapCategory:'Outros'},{...e,scrap:2,scrapCategory:'Desvio dimensional'},{...e,scrap:0}]);
 assert.deepEqual(rows.map(r=>[r.count,r.share,r.cumulative]),[[8,80,80],[2,20,100]]);
 assert.deepEqual(qualityBreakdown([]),[]);
});

import { shiftWindow,periodId,validatePeriod,periodMetrics,summarizePeriods,unionMinutes,type ProductionPeriod,type Downtime } from '../src/app/models.ts';
const periodDate=day(-2);
const window6=shiftWindow(periodDate,'1º turno')!;
const period6:ProductionPeriod={id:periodId('M-001',periodDate,'1º turno'),machineId:'M-001',date:periodDate,shift:'1º turno',...window6,idealRate:60,confirmedAt:new Date().toISOString()};
const at6=(minute:number)=>new Date(Date.parse(window6.startAt)+minute*60000).toISOString();
const stop6=(id:string,start:number,end:number|null,reason:Downtime['reason']='Falha mecânica'):Downtime=>({id,machineId:'M-001',orderId:null,reason,kind:'Não planejada',description:'Teste',startedAt:at6(start),endedAt:end===null?null:at6(end)});
function fixture6(good=360,scrap=60){
 const s=makeSeed(),entry={...s.entries[0],date:periodDate,shift:'1º turno',orderId:'OP-1001',good,scrap};
 return {...s,periods:[period6],entries:[entry],downtimes:[stop6('PD-1',60,120)]};
}
test('OEE conhecido: 480min planejados, 60 de parada, 420 peças a 60/h, 360 boas',()=>{
 const r=periodMetrics(fixture6(),period6);
 assert.equal(r.planned,480);assert.equal(r.downtime,60);assert.equal(r.runtime,420);
 assert.equal(r.availability,87.5);assert.equal(r.performance,100);assert.equal(r.quality,360/420*100);
 assert.equal(r.oee,75);assert.equal(r.mtbf,420);assert.equal(r.mttr,60);
});
test('recorta paradas na janela e une intervalos sobrepostos sem duplicar perdas',()=>{
 const d=fixture6(100,0);d.downtimes=[stop6('1',-20,30),stop6('2',20,60),stop6('3',470,520),stop6('4',-100,-20),{...stop6('5',10,80),machineId:'M-002'}];
 const r=periodMetrics(d,period6);
 assert.equal(r.downtime,70);assert.equal(r.runtime,410);assert.equal(r.failureCount,2);
 assert.equal(unionMinutes([{start:0,end:60000},{start:30000,end:120000}]),2);
});
test('terceiro turno cruza meia-noite e usa a data de início',()=>{
 const w=shiftWindow('2026-12-31','3º turno')!;
 assert.equal(day(0,new Date(w.startAt)),'2026-12-31');assert.equal(day(0,new Date(w.endAt)),'2027-01-01');
 assert.equal(new Date(w.startAt).getHours(),22);assert.equal(new Date(w.endAt).getHours(),6);
});
test('valida janela, turno já encerrado, capacidade ideal e identificador',()=>{
 const d=fixture6();
 assert.equal(validatePeriod(d,period6),null);
 assert.ok(validatePeriod(d,{...period6,startAt:at6(-1)}));
 assert.ok(validatePeriod(d,{...period6,endAt:at6(481)}));
 assert.ok(validatePeriod(d,{...period6,idealRate:0}));
 assert.ok(validatePeriod(d,{...period6,id:'errado'}));
 assert.ok(validatePeriod(d,period6,Date.parse(period6.endAt)-1));
});
test('apontamentos de outros turnos, datas e máquinas não entram no cálculo',()=>{
 const d=fixture6(),e=d.entries[0];d.entries.push({...e,id:'X1',shift:'2º turno'},{...e,id:'X2',date:day(-1)},{...e,id:'X3',orderId:'OP-1002'});
 assert.equal(periodMetrics(d,period6).produced,420);
});
test('capacidade excedida ou parada aberta torna OEE indisponível, sem limitar a 100%',()=>{
 const d=fixture6(500,0);let r=periodMetrics(d,period6);assert.ok(r.performance!>100);assert.equal(r.oee,null);assert.match(r.issue!,/capacidade/);
 d.entries=[];d.downtimes=[stop6('X',60,null)];r=periodMetrics(d,period6);assert.equal(r.oee,null);assert.match(r.issue!,/aberto/);
});
test('turno confirmado sem produção tem OEE zero; ausência de turnos não tem OEE',()=>{
 const d=fixture6(0,0),r=periodMetrics(d,period6);assert.equal(r.oee,0);assert.equal(r.quality,null);assert.equal(r.performance,0);
 assert.equal(summarizePeriods([]).oee,null);
});
test('turno integralmente parado: zero OEE sem divisão por zero',()=>{
 const d=fixture6(0,0);d.downtimes=[stop6('X',0,480)];const r=periodMetrics(d,period6);
 assert.equal(r.runtime,0);assert.equal(r.availability,0);assert.equal(r.performance,null);assert.equal(r.oee,0);
});
test('consolidação pondera tempo ideal e exclui inconsistências',()=>{
 const r1=periodMetrics(fixture6(),period6);
 const p2={...period6,idealRate:120,endAt:at6(240)};
 const d2=fixture6(180,20);d2.periods=[p2];d2.downtimes=[];
 const r2=periodMetrics(d2,p2);
 const bad=periodMetrics(fixture6(1000,0),period6);
 const s=summarizePeriods([r1,r2,bad]);
 assert.equal(s.count,2);assert.equal(s.excluded,1);assert.equal(s.planned,720);
 assert.equal(s.oee,450/720*100);
 assert.ok(Math.abs(s.availability!*s.performance!*s.quality!/10000-s.oee!)<1e-9);
});
test('migração de v5 não inventa períodos planejados e mantém paradas e produção',()=>{
 const {periods,...old}=makeSeed();const d=migrateProduction(old);
 assert.deepEqual(d.periods,[]);assert.deepEqual(d.downtimes,old.downtimes);assert.deepEqual(d.entries,old.entries);
 assert.ok(makeSeed().periods.length>0);
});
test('MTBF e MTTR sem falhas são indisponíveis, setup não conta como falha',()=>{
 const d=fixture6(100,0);d.downtimes=[stop6('1',60,120,'Setup / troca de ferramenta')];const r=periodMetrics(d,period6);
 assert.equal(r.failureCount,0);assert.equal(r.mtbf,null);assert.equal(r.mttr,null);
});
