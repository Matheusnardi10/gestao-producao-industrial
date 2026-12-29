package br.com.gestaoproducao.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;

/** Explicit opt-in during step 8; the original memory mode remains available. */
@Configuration
@Profile("postgres")
public class PostgresConfig {
    @Bean(destroyMethod="close")
    public HikariDataSource dataSource(
            @Value("${app.database.url}") String url,
            @Value("${app.database.username}") String username,
            @Value("${app.database.password}") String password) {
        if(password.isBlank()) {
            throw new IllegalStateException("Defina DB_PASSWORD no ambiente local antes de iniciar o perfil postgres.");
        }
        if(!url.startsWith("jdbc:postgresql:") || username.isBlank()) {
            throw new IllegalStateException("Configure DB_URL e DB_USER para PostgreSQL.");
        }
        HikariConfig config=new HikariConfig();
        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);
        config.setPoolName("industrial-postgres");
        config.setMaximumPoolSize(5);
        config.setConnectionTimeout(5000);
        config.setInitializationFailTimeout(5000);
        return new HikariDataSource(config);
    }
}
