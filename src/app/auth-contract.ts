export const ROLES = ['ADMIN','SUPERVISOR','OPERATOR','VIEWER'] as const;
export type Role = typeof ROLES[number];
export type AuthUser = {id:string;username:string;name:string;role:Role};
export type AuthSession = {accessToken:string;expiresAt:number;user:AuthUser};
export const ROLE_LABELS:Record<Role,string> = {ADMIN:'Administrador',SUPERVISOR:'Supervisor',OPERATOR:'Operador',VIEWER:'Consulta'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invalid=()=>new Error('A API retornou uma resposta de autenticação inválida.');
function object(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw invalid();
  return value as Record<string,unknown>;
}
export function decodeUser(value:unknown):AuthUser{
  const u=object(value);
  if(typeof u.id!=='string'||!uuid.test(u.id)||typeof u.username!=='string'||!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(u.username)||
     typeof u.name!=='string'||!u.name.trim()||!(ROLES as readonly unknown[]).includes(u.role))throw invalid();
  return {id:u.id,username:u.username,name:u.name,role:u.role as Role};
}
export function decodeLogin(value:unknown,now=Date.now()):AuthSession{
  const r=object(value);
  const expiresAt=typeof r.expiresAt==='string'?Date.parse(r.expiresAt):NaN;
  if(r.tokenType!=='Bearer'||typeof r.accessToken!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(r.accessToken)||
     !Number.isFinite(expiresAt)||expiresAt<=now||expiresAt-now>31*60_000)throw invalid();
  return {accessToken:r.accessToken,expiresAt,user:decodeUser(r.user)};
}
export function isProtectedApiUrl(url:string):boolean{
  // Only relative same-origin proxy paths; never send a credential to external URLs.
  const path=url.split(/[?#]/,1)[0];
  return /^\/api\/[a-z]/.test(path)&&path!=='/api/saude'&&path!=='/api/auth/login';
}
export function safeReturnUrl(value:unknown):string{
  if(typeof value!=='string'||value.length>2048||/[\\\u0000-\u001f\u007f]/.test(value)||value.startsWith('//'))return '/';
  const path=value.split(/[?#]/,1)[0];
  return /^\/(?:$|(?:maquinas|ordens)(?:\/[A-Za-z0-9_-]+)?$|(?:apontamentos|paradas|indicadores|qualidade|manutencao|setores|produtos|operadores)$)/.test(path)?value:'/';
}
export function canManage(role:Role|null,local=false):boolean{
  return local||role==='ADMIN'||role==='SUPERVISOR';
}
export function canCreateEntryOrStop(role:Role|null,local=false):boolean{
  return canManage(role,local)||role==='OPERATOR';
}
