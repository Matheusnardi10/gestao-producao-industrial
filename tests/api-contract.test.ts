import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeSnapshot,emptyData,recordPayload,transitionPayload,stopPayload,periodPayload,endpoints} from '../src/app/api-contract.ts';
import {periodMetrics,shiftWindow} from '../src/app/models.ts';
const now='2026-12-28T12:00:00Z';
const snapshot={
  sectors:[{id:'ST-x',name:'Usinagem',description:'',status:'ACTIVE'}],
  products:[{id:'PR-x',code:'P1',name:'Eixo',description:'',status:'ACTIVE'}],
  operators:[{id:'OPR-x',registration:'1001',name:'Operador',sectorId:null,status:'ACTIVE'}],
  machines:[{id:'M-x',name:'Torno',sectorId:'ST-x',status:'OPERATING',capacity:100}],
  orders:[{id:'OP-x',productId:'PR-x',machineId:'M-x',target:100,due:'2026-12-30',priority:'HIGH',status:'PAUSED',history:[{type:'CREATED',timestamp:now,detail:'',status:'PLANNED'},{type:'STOP_STARTED',timestamp:now,detail:'Parada',status:'PAUSED'}]}],
  entries:[{id:'AP-x',orderId:'OP-x',date:'2026-12-28',shift:'FIRST',operatorId:'OPR-x',good:10,scrap:0,scrapCategory:null,reason:''}],
  maintenance:[{id:'MT-x',machineId:'M-x',type:'PREVENTIVE',date:'2026-12-28',responsible:'Equipe',description:'Teste',status:'SCHEDULED'}],
  downtimes:[{id:'PD-x',machineId:'M-x',orderId:'OP-x',reason:'MECHANICAL',kind:'UNPLANNED',description:'Falha',startedAt:now,endedAt:null}],
  periods:[{id:'PER-x',machineId:'M-x',date:'2026-12-28',shift:'FIRST',startAt:'2026-12-28T09:00:00Z',endAt:'2026-12-28T17:00:00Z',idealRate:100,confirmedAt:now}]
};
test('snapshot inclui todos os recursos e traduz códigos sem misturar demonstração',()=>{
  const d=decodeSnapshot(snapshot);
  assert.equal(d.sectors[0].status,'Ativo');assert.equal(d.machines[0].status,'Operando');
  assert.equal(d.operators[0].sectorId,'');assert.equal(d.orders[0].status,'Pausada');
  assert.equal(d.orders[0].priority,'Alta');assert.equal(d.orders[0].history[1].type,'Pausada');
  assert.equal(d.orders[0].history[1].id,'OP-x-EV-2');assert.equal(d.entries[0].shift,'1º turno');
  assert.equal(d.entries[0].scrapCategory,'');assert.equal(d.maintenance[0].type,'Preventiva');
  assert.equal(d.maintenance[0].status,'Agendada');assert.equal(d.downtimes[0].reason,'Falha mecânica');
  assert.equal(d.downtimes[0].endedAt,null);
});
test('snapshot vazio continua vazio e contrato incompleto ou enum inválido falha',()=>{
  assert.deepEqual(decodeSnapshot(emptyData()),emptyData());
  assert.throws(()=>decodeSnapshot({sectors:[]}));
  assert.throws(()=>decodeSnapshot({...snapshot,machines:[{...snapshot.machines[0],status:'INVALID'}]}));
});
test('payload dos sete cadastros usa os contratos Java sem IDs ou histórico',()=>{
  const d=decodeSnapshot(snapshot);
  for(const c of Object.keys(endpoints) as (keyof typeof endpoints)[]){
    const body=recordPayload(c,d[c][0]);
    assert.equal(Object.hasOwn(body,'id'),false);
  }
  assert.deepEqual(recordPayload('orders',d.orders[0]),{productId:'PR-x',machineId:'M-x',target:100,due:'2026-12-30',priority:'HIGH'});
  assert.equal(recordPayload('operators',d.operators[0]).sectorId,null);
  assert.deepEqual(recordPayload('entries',d.entries[0]),{orderId:'OP-x',date:'2026-12-28',shift:'FIRST',operatorId:'OPR-x',good:10,scrap:0,scrapCategory:null,reason:''});
});
test('refugo classificado, transições e paradas são traduzidos',()=>{
  const d=decodeSnapshot(snapshot);
  assert.equal(recordPayload('entries',{...d.entries[0],scrap:1,scrapCategory:'Desvio dimensional',reason:'Medida'}).scrapCategory,'DIMENSIONAL');
  assert.throws(()=>recordPayload('entries',{...d.entries[0],scrap:1,scrapCategory:''}));
  assert.deepEqual(transitionPayload('resume',''),{action:'RESUME',reason:''});
  assert.deepEqual(stopPayload({machineId:'M-x',reason:'Falha elétrica',kind:'Não planejada',description:'Teste'}),{machineId:'M-x',reason:'ELECTRICAL',kind:'UNPLANNED',description:'Teste'});
});
test('apuração preserva identificador UUID da API e chave composta para cálculos locais',()=>{
  const d=decodeSnapshot(snapshot),p=d.periods[0];
  assert.equal(p.apiId,'PER-x');assert.equal(p.id,'M-x|2026-12-28|1º turno');
  assert.deepEqual(periodPayload(p),{machineId:'M-x',date:'2026-12-28',shift:'FIRST',startAt:'2026-12-28T09:00:00Z',endAt:'2026-12-28T17:00:00Z',idealRate:100,confirmed:true});
  const window=shiftWindow(p.date,p.shift)!;
  const local={...p,...window};
  const noStop={...d,periods:[local],downtimes:[]};
  assert.equal(periodMetrics(noStop,local,Date.parse('2026-12-31T20:00:00Z')).issue,null);
});
