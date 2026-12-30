package br.com.gestaoproducao.config;

import br.com.gestaoproducao.security.InitialAdminService;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("postgres")
public class InitialAdminConfig {
    @Bean
    @ConditionalOnProperty(name="app.admin.bootstrap", havingValue="true")
    ApplicationRunner initialAdmin(InitialAdminService service,
            @Value("${app.admin.username:}") String username,
            @Value("${app.admin.name:}") String name,
            @Value("${app.admin.password:}") String password) {
        return args -> {
            var result = service.createIfEmpty(username, name, password);
            var log = LoggerFactory.getLogger(InitialAdminConfig.class);
            if (result == InitialAdminService.Result.CREATED) {
                log.info("Administrador inicial criado. Desative APP_ADMIN_BOOTSTRAP e remova APP_ADMIN_PASSWORD do ambiente.");
            } else {
                log.info("Provisionamento ignorado: já existe usuário cadastrado. Nenhuma credencial foi alterada.");
            }
        };
    }
}
