package br.com.gestaoproducao.config;
import java.time.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
@Configuration
public class TimeConfig {
    @Bean Clock clock(@Value("${app.zone:America/Sao_Paulo}") String zone){return Clock.system(ZoneId.of(zone));}
}
