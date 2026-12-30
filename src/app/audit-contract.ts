export const ACTIONS={CREATE:'Cadastro',UPDATE:'Alteração',DELETE:'Exclusão',TRANSITION:'Transição de ordem',OPEN:'Abertura de parada',CLOSE:'Encerramento de parada',RESET_PASSWORD:'Redefinição de senha',LOGIN_SUCCESS:'Login realizado',LOGIN_FAILURE:'Login não realizado'} as const;
export const RESOURCES={SECTOR:'Setor',PRODUCT:'Produto',OPERATOR:'Operador',MACHINE:'Máquina',ORDER:'Ordem de produção',ENTRY:'Apontamento',MAINTENANCE:'Manutenção',DOWNTIME:'Parada',PERIOD:'Apuração',USER:'Usuário',AUTH:'Autenticação'} as const;
export type AuditAction=keyof typeof ACTIONS;
export type AuditResource=keyof typeof RESOURCES;
export type AuditEvent={id:string;occurredAt:string;actorId:string|null;actorUsername:string|null;actorRole:string|null;action:AuditAction;resource:AuditResource;resourceId:string|null;detail:string|null};
export type AuditPage={items:AuditEvent[];page:number;size:number;total:number};
const nullable=(value:unknown):value is string|null=>value===null||typeof value==='string';
export function decodeAuditPage(value:unknown):AuditPage{
  if(!value||typeof value!=='object')throw new Error('Resposta de auditoria inválida.');
  const v=value as Record<string,unknown>;
  if(!Array.isArray(v.items)||!Number.isSafeInteger(v.page)||Number(v.page)<0||!Number.isSafeInteger(v.size)||Number(v.size)<1||Number(v.size)>100||
    !Number.isSafeInteger(v.total)||Number(v.total)<0||v.items.length>Number(v.size))throw new Error('Resposta de auditoria inválida.');
  const items=v.items.map((e:unknown):AuditEvent=>{
    if(!e||typeof e!=='object')throw new Error('Evento inválido.');
    const r=e as Record<string,unknown>;
    if(typeof r.id!=='string'||!/^\d+$/.test(r.id)||typeof r.occurredAt!=='string'||!Number.isFinite(Date.parse(r.occurredAt))||
      typeof r.action!=='string'||!Object.hasOwn(ACTIONS,r.action)||typeof r.resource!=='string'||!Object.hasOwn(RESOURCES,r.resource)||
      !nullable(r.actorId)||!nullable(r.actorUsername)||!nullable(r.actorRole)||!nullable(r.resourceId)||!nullable(r.detail))throw new Error('Evento inválido.');
    return {id:r.id,occurredAt:r.occurredAt,actorId:r.actorId,actorUsername:r.actorUsername,actorRole:r.actorRole,action:r.action as AuditAction,resource:r.resource as AuditResource,resourceId:r.resourceId,detail:r.detail};
  });
  return {items,page:Number(v.page),size:Number(v.size),total:Number(v.total)};
}
