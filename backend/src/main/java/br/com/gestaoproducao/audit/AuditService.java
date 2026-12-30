package br.com.gestaoproducao.audit;

import br.com.gestaoproducao.domain.Domain.Identified;
import br.com.gestaoproducao.dto.Requests.TransitionInput;
import br.com.gestaoproducao.security.AccountAccess;
import br.com.gestaoproducao.security.JwtTokens;
import br.com.gestaoproducao.service.BusinessException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;

/** Records only server-defined metadata. No request bodies, credentials or bearer tokens. */
@Service
@Profile("postgres")
public class AuditService {
    public enum Action { CREATE, UPDATE, DELETE, TRANSITION, OPEN, CLOSE, RESET_PASSWORD, LOGIN_SUCCESS, LOGIN_FAILURE }
    public enum Resource { SECTOR, PRODUCT, OPERATOR, MACHINE, ORDER, ENTRY, MAINTENANCE, DOWNTIME, PERIOD, USER, AUTH }
    public record Actor(UUID id,String username,String role) {}
    public record Event(String id,Instant occurredAt,UUID actorId,String actorUsername,String actorRole,Action action,Resource resource,String resourceId,String detail) {}
    public record Page(List<Event> items,int page,int size,long total) {}
    private final JdbcTemplate jdbc;
    public AuditService(JdbcTemplate jdbc){this.jdbc=jdbc;}

    public static Actor actor(AccountAccess.User u){return new Actor(u.id(),u.username(),u.role());}
    public void append(Actor a,Action action,Resource resource,String id,String detail){
        jdbc.update("INSERT INTO auditoria(actor_id,actor_username,actor_role,action,resource,resource_id,detail) VALUES(?,?,?,?,?,?,?)",
            a==null?null:a.id(),a==null?null:a.username(),a==null?null:a.role(),action.name(),resource.name(),id,detail);
    }
    public Actor userActor(UUID id){
        return jdbc.queryForObject("SELECT id,username,role_code FROM usuarios WHERE id=?", (r,n)->new Actor(r.getObject("id",UUID.class),r.getString("username"),r.getString("role_code")),id);
    }
    private record Mutation(Action action,Resource resource,String detail) {}
    private Mutation mutation(String method,Object[] args){
        return switch(method){
            case "saveSector" -> save(Resource.SECTOR,args);
            case "saveProduct" -> save(Resource.PRODUCT,args);
            case "saveOperator" -> save(Resource.OPERATOR,args);
            case "saveMachine" -> save(Resource.MACHINE,args);
            case "saveOrder" -> save(Resource.ORDER,args);
            case "saveEntry" -> save(Resource.ENTRY,args);
            case "saveMaintenance" -> save(Resource.MAINTENANCE,args);
            case "deleteSector" -> new Mutation(Action.DELETE,Resource.SECTOR,null);
            case "deleteProduct" -> new Mutation(Action.DELETE,Resource.PRODUCT,null);
            case "deleteOperator" -> new Mutation(Action.DELETE,Resource.OPERATOR,null);
            case "deleteMachine" -> new Mutation(Action.DELETE,Resource.MACHINE,null);
            case "deleteOrder" -> new Mutation(Action.DELETE,Resource.ORDER,null);
            case "deleteEntry" -> new Mutation(Action.DELETE,Resource.ENTRY,null);
            case "deleteMaintenance" -> new Mutation(Action.DELETE,Resource.MAINTENANCE,null);
            case "deletePeriod" -> new Mutation(Action.DELETE,Resource.PERIOD,null);
            case "savePeriod" -> new Mutation(Action.CREATE,Resource.PERIOD,null);
            case "startStop" -> new Mutation(Action.OPEN,Resource.DOWNTIME,null);
            case "endStop" -> new Mutation(Action.CLOSE,Resource.DOWNTIME,null);
            case "transition" -> new Mutation(Action.TRANSITION,Resource.ORDER,((TransitionInput)args[1]).action().name());
            default -> null;
        };
    }
    private Mutation save(Resource resource,Object[] args){return new Mutation(args[0]==null?Action.CREATE:Action.UPDATE,resource,null);}
    /** Within industrial transaction, revalidate the active actor and role before a mutation.
      * Non-HTTP service invocations (seed/tests) have no JWT and are not user events. */
    public Actor authorizeIndustrial(String method,Object[] args){
        if(mutation(method,args)==null)return null;
        if(!(SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken token))return null;
        UUID id=UUID.fromString(token.getToken().getSubject());
        var actor=jdbc.query("SELECT id,username,role_code FROM usuarios WHERE id=? AND active AND auth_version=? FOR SHARE",
             (r,n)->new Actor(r.getObject("id",UUID.class),r.getString("username"),r.getString("role_code")),id,JwtTokens.version(token.getToken()))
            .stream().findFirst().orElseThrow(()->new BusinessException(401,"UNAUTHORIZED","Sessão inválida."));
        boolean operational=method.equals("saveEntry")&&args[0]==null||method.equals("startStop")||method.equals("endStop");
        if(!actor.role().equals("ADMIN")&&!actor.role().equals("SUPERVISOR")&&!(operational&&actor.role().equals("OPERATOR")))
            throw new BusinessException(403,"FORBIDDEN","Você não tem permissão para esta operação.");
        return actor;
    }
    public void industrial(Actor actor,String method,Object[] args,Object result){
        if(actor==null)return;
        Mutation m=mutation(method,args);
        if(m==null)return;
        String id=result instanceof Identified i?i.id():(String)args[0];
        append(actor,m.action(),m.resource(),id,m.detail());
    }
    public Page query(Resource resource,Action action,String username,int page,int size){
        if(page<0||page>10000||size<1||size>100)throw BusinessException.invalid("Paginação inválida.");
        StringBuilder where=new StringBuilder(" WHERE true");List<Object> params=new ArrayList<>();
        if(resource!=null){where.append(" AND resource=?");params.add(resource.name());}
        if(action!=null){where.append(" AND action=?");params.add(action.name());}
        if(username!=null&&!username.isBlank()){
            String value=username.strip().toLowerCase(java.util.Locale.ROOT);
            if(value.length()>64)throw BusinessException.invalid("Usuário inválido.");
            where.append(" AND actor_username=?");params.add(value);
        }
        Long total=jdbc.queryForObject("SELECT count(*) FROM auditoria"+where,Long.class,params.toArray());
        params.add(size);params.add((long)page*size);
        var items=jdbc.query("SELECT * FROM auditoria"+where+" ORDER BY occurred_at DESC,id DESC LIMIT ? OFFSET ?",(rs,n)->new Event(
            Long.toString(rs.getLong("id")),rs.getObject("occurred_at",OffsetDateTime.class).toInstant(),rs.getObject("actor_id",UUID.class),
            rs.getString("actor_username"),rs.getString("actor_role"),Action.valueOf(rs.getString("action")),Resource.valueOf(rs.getString("resource")),
            rs.getString("resource_id"),rs.getString("detail")),params.toArray());
        return new Page(items,page,size,total==null?0:total);
    }
}
