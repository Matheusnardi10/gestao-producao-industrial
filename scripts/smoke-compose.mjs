// Run against an isolated instance only. Creates one sector and one read-only account.
import assert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import { randomUUID, randomBytes } from 'node:crypto';

const phase = process.argv[2];
const stateFile = process.argv[3];
assert.ok(['initial','verify'].includes(phase) && stateFile, 'Usage: node scripts/smoke-compose.mjs initial|verify <state-file>');
const base = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4200';
assert.ok(process.env.APP_ADMIN_PASSWORD, 'Set the isolated test administrator password.');
const admin = process.env.APP_ADMIN_USERNAME || 'admin';
const password = process.env.APP_ADMIN_PASSWORD;
async function request(path, { method = 'GET', token, body, status = 200 } = {}) {
  const response = await fetch(base + path, {
    method, signal: AbortSignal.timeout(15000),
    headers: { ...(token ? { Authorization: 'Bearer '+token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  assert.equal(response.status, status, method+' '+path+' status');
  return response;
}
async function json(path, options) { return (await request(path,options)).json(); }
async function login(username, secret) {
  const session = await json('/api/auth/login',{method:'POST',body:{username,password:secret}});
  assert.ok(typeof session.accessToken==='string' && session.accessToken.length>0,'Login returned an access token');
  return session.accessToken;
}
const health = await json('/api/saude');
assert.equal(health.status,'UP');
assert.equal(health.storage,'postgres');
const landing = await request('/auditoria');
assert.match(landing.headers.get('content-type') || '',/text\/html/);
assert.match(await landing.text(),/<app-root/i,'SPA route returns the Angular entry point');
await request('/api/snapshot',{status:401});
const token = await login(admin,password);
const schema = await json('/api/banco/esquema',{token});
assert.equal(schema.status,'UP');
assert.equal(schema.migration,'4');
assert.equal(schema.tableCount,13);
if(phase==='initial'){
  const suffix = randomUUID().slice(0,12);
  const created = await json('/api/setores',{method:'POST',token,status:201,body:{name:'CI setor '+suffix,description:'Teste isolado',status:'ACTIVE'}});
  const username = 'ci-viewer-'+suffix;
  const viewerPassword = randomBytes(24).toString('hex');
  const viewer = await json('/api/usuarios',{method:'POST',token,status:201,body:{username,name:'CI Consulta',role:'VIEWER',password:viewerPassword}});
  const viewerToken = await login(username,viewerPassword);
  await request('/api/snapshot',{token:viewerToken});
  await request('/api/auditoria',{token:viewerToken,status:403});
  await request('/api/setores',{method:'POST',status:403,token:viewerToken,body:{name:'Não deve ser criado',description:'',status:'ACTIVE'}});
  const audit = await json('/api/auditoria?resource=SECTOR&action=CREATE',{token});
  assert.ok(audit.items.some(e=>e.resourceId===created.id&&e.actorUsername===admin),'Sector creation is audited');
  await writeFile(stateFile,JSON.stringify({sectorId:created.id,viewerId:viewer.id,username}),{flag:'wx',mode:0o600});
  console.log('Smoke inicial: Angular, API, migrações, login, cadastro, auditoria e permissões OK.');
}else{
  const expected = JSON.parse(await readFile(stateFile,'utf8'));
  const created = await json('/api/setores/'+expected.sectorId,{token});
  assert.equal(created.id,expected.sectorId);
  const users = await json('/api/usuarios',{token});
  assert.ok(users.some(u=>u.id===expected.viewerId&&u.username===expected.username&&u.role==='VIEWER'),'Viewer persists after restart');
  const audit = await json('/api/auditoria?resource=SECTOR&action=CREATE',{token});
  assert.ok(audit.items.some(e=>e.resourceId===expected.sectorId),'Audit persists after restart');
  console.log('Smoke persistência: setor, usuário e auditoria preservados.');
}
