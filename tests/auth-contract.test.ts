import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeLogin, decodeUser, isProtectedApiUrl, safeReturnUrl, canManage, canCreateEntryOrStop } from '../src/app/auth-contract.ts';
const now=Date.parse('2026-12-30T12:00:00Z');
const user={id:'01234567-89ab-4cde-8f00-0123456789ab',username:'admin',name:'Administrador',role:'ADMIN'};
const response={accessToken:'abc.def.ghi',tokenType:'Bearer',expiresAt:new Date(now+30*60_000).toISOString(),user};
test('decodifica resposta de login da API e mantém apenas campos necessários',()=>{
  const s=decodeLogin({...response,user:{...user,passwordHash:'não copiar'}},now);
  assert.deepEqual(s,{accessToken:response.accessToken,expiresAt:now+30*60_000,user});
});
test('rejeita token malformado e tipo de token inesperado',()=>{
  for(const value of [{...response,accessToken:'invalid'},{...response,tokenType:'Basic'},{}])
    assert.throws(()=>decodeLogin(value,now));
});
test('rejeita expiração ausente, vencida ou discrepante',()=>{
  for(const expiresAt of [undefined,'invalid',new Date(now).toISOString(),new Date(now+60*60_000).toISOString()])
    assert.throws(()=>decodeLogin({...response,expiresAt},now));
});
test('rejeita identidade com perfil não reconhecido ou campos inválidos',()=>{
  for(const value of [{...user,role:'ROOT'},{...user,id:'fake'},{...user,username:'UPPER'},{...user,name:''},null])
    assert.throws(()=>decodeUser(value));
});
test('anexa Bearer apenas às rotas relativas protegidas do proxy',()=>{
  for(const url of ['/api/auth/me','/api/snapshot','/api/ordens/OP-1','/api/setores?filtro=x'])
    assert.equal(isProtectedApiUrl(url),true);
  for(const url of ['/api/saude','/api/auth/login','/api/auth/login?x=1','https://example.com/api/snapshot','//example.com/api/x','/assets/file','api/snapshot'])
    assert.equal(isProtectedApiUrl(url),false);
});
test('preserva navegação para rotas industriais e filtros internos',()=>{
  for(const url of ['/','/setores','/ordens/OP-123?filtro=x','/apontamentos?nova=OP-123','/qualidade'])
    assert.equal(safeReturnUrl(url),url);
});
test('bloqueia redirecionamentos externos, login circular, rotas desconhecidas e caracteres perigosos',()=>{
  for(const url of ['//example.com','https://example.com','/login','/api/saude','/maquinas/../login','/maquinas/%2f%2fevil','/ordens\\x','/setores\n',null,42])
    assert.equal(safeReturnUrl(url),'/');
});
test('ADMIN e SUPERVISOR podem gerenciar e registrar operações',()=>{
  for(const role of ['ADMIN','SUPERVISOR'] as const){
    assert.equal(canManage(role),true);assert.equal(canCreateEntryOrStop(role),true);
  }
});
test('operador registra apontamento e parada, mas não gerencia demais registros',()=>{
  assert.equal(canManage('OPERATOR'),false);assert.equal(canCreateEntryOrStop('OPERATOR'),true);
});
test('consulta e usuário ausente não escrevem; demonstração é independente',()=>{
  for(const role of ['VIEWER',null] as const){assert.equal(canManage(role),false);assert.equal(canCreateEntryOrStop(role),false);}
  assert.equal(canManage(null,true),true);
});

import { decodeAccounts, passwordError, userError } from '../src/app/auth-contract.ts';
test('administração decodifica somente campos públicos e rejeita status inválido',()=>{
  const record={...user,active:true,createdAt:'2026-12-30T12:00:00Z',updatedAt:'2026-12-30T12:00:00Z'};
  assert.deepEqual(decodeAccounts([{...record,passwordHash:'não copiar',authVersion:4}]),[record]);
  assert.throws(()=>decodeAccounts([{...record,active:'true'}]));
  assert.throws(()=>decodeAccounts([{...record,createdAt:'invalid'}]));
});
test('valida limites BCrypt em caracteres e bytes UTF-8',()=>{
  assert.equal(passwordError('Senha longa teste!','Senha longa teste!'),'');
  assert.notEqual(passwordError('curta','curta'),'');
  assert.notEqual(passwordError('🔑'.repeat(19),'🔑'.repeat(19)),'');
  assert.notEqual(passwordError('Senha longa teste!','diferente'),'');
});
test('valida cadastro e preserva retorno interno de usuários',()=>{
  assert.equal(userError('Nome',' Test.User ','VIEWER',true),'');
  assert.notEqual(userError('','abc','VIEWER',true),'');
  assert.notEqual(userError('Nome','a b','VIEWER',true),'');
  assert.equal(safeReturnUrl('/usuarios'),'/usuarios');
});
