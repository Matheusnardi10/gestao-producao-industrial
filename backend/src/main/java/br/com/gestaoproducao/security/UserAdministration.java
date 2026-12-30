package br.com.gestaoproducao.security;

import br.com.gestaoproducao.service.BusinessException;
import br.com.gestaoproducao.audit.AuditService;
import br.com.gestaoproducao.audit.AuditService.*;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("postgres")
public class UserAdministration {
    public enum Role { ADMIN, SUPERVISOR, OPERATOR, VIEWER }
    public record Account(UUID id,String username,String name,Role role,boolean active,Instant createdAt,Instant updatedAt) {}
    private static final String SELECT="SELECT id,username,name,role_code,active,created_at,updated_at FROM usuarios";
    private final JdbcTemplate jdbc;
    private final AccountPasswords passwords=new AccountPasswords();
    private final AuditService audit;
    public UserAdministration(JdbcTemplate jdbc,AuditService audit){this.jdbc=jdbc;this.audit=audit;}

    private static Account row(java.sql.ResultSet r,int n) throws java.sql.SQLException {
        return new Account(r.getObject("id",UUID.class),r.getString("username"),r.getString("name"),
            Role.valueOf(r.getString("role_code")),r.getBoolean("active"),
            r.getObject("created_at",OffsetDateTime.class).toInstant(),r.getObject("updated_at",OffsetDateTime.class).toInstant());
    }
    public List<Account> list(){return jdbc.query(SELECT+" ORDER BY username",UserAdministration::row);}
    private Account find(UUID id){return jdbc.query(SELECT+" WHERE id=?",UserAdministration::row,id).stream()
        .findFirst().orElseThrow(()->BusinessException.notFound("Usuário não encontrado."));}
    // Serialize administrative mutations, including concurrent privilege changes.
    private void authorizeMutation(UUID actor,long version){
        jdbc.execute("LOCK TABLE usuarios IN SHARE ROW EXCLUSIVE MODE");
        Integer count=jdbc.queryForObject("SELECT count(*) FROM usuarios WHERE id=? AND active AND role_code='ADMIN' AND auth_version=?",Integer.class,actor,version);
        if(count==null||count!=1)throw new BusinessException(403,"FORBIDDEN","Você não tem permissão para esta operação.");
    }
    private String name(String value){
        String result=value==null?"":value.strip();
        if(result.isEmpty()||result.codePointCount(0,result.length())>120)throw BusinessException.invalid("Informe um nome de até 120 caracteres.");
        return result;
    }
    private String hash(String password){
        try{return passwords.hash(password);}catch(IllegalArgumentException e){throw BusinessException.invalid(e.getMessage());}
    }
    @Transactional
    public Account create(UUID actor,long version,String username,String name,Role role,String password){
        String normalized=username==null?"":username.strip().toLowerCase(Locale.ROOT);
        if(!normalized.matches("[a-z0-9][a-z0-9._-]{2,63}"))throw BusinessException.invalid("Usuário: 3 a 64 caracteres, letras, números, ponto, hífen ou sublinhado.");
        if(role==null)throw BusinessException.invalid("Informe o perfil.");
        String cleanName=name(name),hashed=hash(password);
        authorizeMutation(actor,version);
        if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM usuarios WHERE username=?)",Boolean.class,normalized)))
            throw BusinessException.conflict("Este nome de usuário já existe.");
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO usuarios(id,username,name,role_code,password_hash,active) VALUES(?,?,?,?,?,true)",id,normalized,cleanName,role.name(),hashed);
        audit.append(audit.userActor(actor),Action.CREATE,Resource.USER,id.toString(),"ROLE="+role.name());
        return find(id);
    }
    @Transactional
    public Account update(UUID actor,long version,UUID id,String name,Role role,Boolean active){
        if(role==null||active==null)throw BusinessException.invalid("Informe o perfil e o status.");
        String cleanName=name(name);
        authorizeMutation(actor,version);
        Account old=find(id);
        if(actor.equals(id)&&(role!=Role.ADMIN||!active))
            throw BusinessException.conflict("Você não pode alterar seu próprio perfil de administrador ou desativar sua conta.");
        jdbc.update("UPDATE usuarios SET name=?,role_code=?,active=?,updated_at=GREATEST(created_at,clock_timestamp()),auth_version=auth_version+? WHERE id=?",
            cleanName,role.name(),active,old.active()!=active?1:0,id);
        audit.append(audit.userActor(actor),Action.UPDATE,Resource.USER,id.toString(),"ROLE="+old.role()+"->"+role+"; ACTIVE="+old.active()+"->"+active);
        return find(id);
    }
    @Transactional
    public void resetPassword(UUID actor,long version,UUID id,String password){
        String hashed=hash(password);
        authorizeMutation(actor,version);
        find(id);
        jdbc.update("UPDATE usuarios SET password_hash=?,auth_version=auth_version+1,updated_at=GREATEST(created_at,clock_timestamp()) WHERE id=?",hashed,id);
        audit.append(audit.userActor(actor),Action.RESET_PASSWORD,Resource.USER,id.toString(),null);
    }
}
