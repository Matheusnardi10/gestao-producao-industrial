package br.com.gestaoproducao.service;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import javax.sql.DataSource;

/** Connectivity check independent of the industrial repositories. */
@Service
@Profile("postgres")
public class DatabaseStatusService {
    private static final Logger log=LoggerFactory.getLogger(DatabaseStatusService.class);
    private final JdbcTemplate jdbc;
    public DatabaseStatusService(DataSource dataSource){this.jdbc=new JdbcTemplate(dataSource);}
    public record DatabaseStatus(String status,String database,String user,String serverVersion,String storage){}
    public DatabaseStatus check(){
        try {
            return jdbc.queryForObject(
                "SELECT current_database(), current_user, current_setting('server_version')",
                (rs,row)->new DatabaseStatus("UP",rs.getString(1),rs.getString(2),rs.getString(3),"postgres")
            );
        } catch(DataAccessException e) {
            throw new BusinessException(503,"DATABASE_UNAVAILABLE","Não foi possível consultar o PostgreSQL.");
        }
    }
    @PostConstruct
    void verifyStartup(){
        DatabaseStatus state=check();
        log.info("PostgreSQL conectado: banco={}, usuario={}, versao={}. Persistência industrial ativa.",
                state.database(),state.user(),state.serverVersion());
    }
}
