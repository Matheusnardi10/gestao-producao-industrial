package br.com.gestaoproducao.config;

import br.com.gestaoproducao.security.AccountAccess;
import br.com.gestaoproducao.security.JwtTokens;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableWebSecurity
public class ApiSecurityConfig {
    private static final String[] INDUSTRIAL = {
        "/api/setores", "/api/setores/**", "/api/produtos", "/api/produtos/**",
        "/api/operadores", "/api/operadores/**", "/api/maquinas", "/api/maquinas/**",
        "/api/ordens", "/api/ordens/**", "/api/apontamentos", "/api/apontamentos/**",
        "/api/manutencoes", "/api/manutencoes/**", "/api/paradas", "/api/paradas/**",
        "/api/apuracoes", "/api/apuracoes/**", "/api/snapshot", "/api/indicadores"};
    private static final String[] ROLES = {"ADMIN","SUPERVISOR","OPERATOR","VIEWER"};

    @Bean @Profile("postgres")
    SecretKey jwtKey(@Value("${app.jwt.secret:}") String secret) {
        return JwtTokens.signingKey(secret);
    }
    @Bean @Profile("postgres")
    JwtDecoder jwtDecoder(SecretKey key, Clock clock) { return JwtTokens.decoder(key, clock); }
    @Bean @Profile("postgres")
    JwtTokens jwtTokens(SecretKey key, Clock clock) { return new JwtTokens(JwtTokens.encoder(key), clock); }

    @Bean @Profile("postgres")
    SecurityFilterChain postgresApi(HttpSecurity http, AccountAccess accounts) throws Exception {
        common(http);
        http.authorizeHttpRequests(auth -> auth
            .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
            .requestMatchers(HttpMethod.GET,"/api/saude").permitAll()
            .requestMatchers(HttpMethod.POST,"/api/auth/login").permitAll()
            .requestMatchers(HttpMethod.GET,"/api/auth/me").hasAnyRole(ROLES)
            .requestMatchers(HttpMethod.GET,"/api/auditoria").hasRole("ADMIN")
            .requestMatchers("/api/usuarios","/api/usuarios/**").hasRole("ADMIN")
            .requestMatchers("/api/banco","/api/banco/**").hasRole("ADMIN")
            .requestMatchers(HttpMethod.GET, INDUSTRIAL).hasAnyRole(ROLES)
            .requestMatchers(HttpMethod.POST,"/api/apontamentos","/api/paradas","/api/paradas/*/encerrar")
                .hasAnyRole("ADMIN","SUPERVISOR","OPERATOR")
            .requestMatchers(INDUSTRIAL).hasAnyRole("ADMIN","SUPERVISOR")
            .anyRequest().denyAll());
        http.oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(token -> {
            var account = accounts.activeAccount(UUID.fromString(token.getSubject()))
                .filter(a -> a.authVersion() == JwtTokens.version(token))
                .orElseThrow(() -> new InvalidBearerTokenException("Token inválido."));
            var user = account.user();
            // Consult the actual current role on each request; do not trust role claims.
            return new JwtAuthenticationToken(token, List.of(new SimpleGrantedAuthority("ROLE_"+user.role())),user.username());
        })).authenticationEntryPoint((req,res,ex)->unauthorized(res))
          .accessDeniedHandler((req,res,ex)->forbidden(res)));
        return http.build();
    }

    /** Separate local demonstration, with no database or administrator accounts. */
    @Bean @Profile("!postgres")
    SecurityFilterChain memoryDemo(HttpSecurity http) throws Exception {
        common(http);
        http.authorizeHttpRequests(auth->auth
            .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
            .requestMatchers(HttpMethod.GET,"/api/saude").permitAll()
            .requestMatchers(INDUSTRIAL).permitAll()
            .anyRequest().denyAll());
        return http.build();
    }

    private static void common(HttpSecurity http) throws Exception {
        // Stateless header-based bearer authentication; never authenticate with cookies.
        http.csrf(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .requestCache(AbstractHttpConfigurer::disable)
            .sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(e->e.authenticationEntryPoint((req,res,ex)->unauthorized(res))
                .accessDeniedHandler((req,res,ex)->forbidden(res)));
    }
    private static void unauthorized(HttpServletResponse response) throws IOException {
        response.setHeader("WWW-Authenticate","Bearer");
        write(response,401,"UNAUTHORIZED","Autenticação necessária ou inválida.");
    }
    private static void forbidden(HttpServletResponse response) throws IOException {
        write(response,403,"FORBIDDEN","Você não tem permissão para esta operação.");
    }
    private static void write(HttpServletResponse response,int status,String code,String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control","no-store");
        response.getWriter().write("{\"code\":\""+code+"\",\"message\":\""+message+"\",\"fields\":{}}");
    }
}
