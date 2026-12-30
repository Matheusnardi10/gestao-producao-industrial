import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeAuditPage} from '../src/app/audit-contract.ts';
import {safeReturnUrl} from '../src/app/auth-contract.ts';
const event={id:'9223372036854775807',occurredAt:'2026-12-30T12:00:00Z',actorId:null,actorUsername:null,actorRole:null,action:'LOGIN_FAILURE',resource:'AUTH',resourceId:null,detail:null};
const page={items:[event],page:0,size:25,total:1};
test('auditoria preserva id bigint como texto e descarta campos desconhecidos',()=>assert.deepEqual(decodeAuditPage({...page,items:[{...event,password:'ignored'}]}),page));
test('rejeita enum, data e paginação inválidos',()=>{
 for(const bad of [{...page,size:101},{...page,page:-1},{...page,items:[{...event,resource:'UNKNOWN'}]},{...page,items:[{...event,occurredAt:'invalid'}]}])
  assert.throws(()=>decodeAuditPage(bad));
});
test('permite retorno para auditoria sem permitir rota externa',()=>{
 assert.equal(safeReturnUrl('/auditoria'),'/auditoria');assert.equal(safeReturnUrl('//evil.example/auditoria'),'/');
});
