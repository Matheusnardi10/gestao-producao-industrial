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
