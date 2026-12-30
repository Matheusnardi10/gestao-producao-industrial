package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.security.AccountAccess;
import br.com.gestaoproducao.security.LoginLimiter;
import br.com.gestaoproducao.audit.AuditService;
import br.com.gestaoproducao.audit.AuditService.*;
import jakarta.servlet.http.HttpServletRequest;
import br.com.gestaoproducao.security.JwtTokens;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@Profile("postgres")
public class AuthController {
    private final AccountAccess accounts;
    private final JwtTokens tokens;
    private final LoginLimiter limiter;
    private final AuditService audit;
    public AuthController(AccountAccess accounts,JwtTokens tokens,LoginLimiter limiter,AuditService audit) {
        this.accounts=accounts; this.tokens=tokens;this.limiter=limiter;this.audit=audit;
    }

    public record LoginRequest(@NotBlank @Size(max=64) String username,
                               @NotBlank @Size(max=72) String password) {
        @Override public String toString() { return "LoginRequest[redacted]"; }
    }
    public record LoginResponse(String accessToken,String tokenType,Instant expiresAt,AccountAccess.User user) {
        @Override public String toString() { return "LoginResponse[redacted]"; }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request,HttpServletRequest servlet) {
        long wait=limiter.acquire(servlet.getRemoteAddr(),request.username());
        if(wait>0)return ResponseEntity.status(429).cacheControl(CacheControl.noStore()).header("Retry-After",Long.toString(wait))
            .body(new ApiExceptionHandler.ApiError("TOO_MANY_ATTEMPTS","Muitas tentativas. Aguarde antes de tentar novamente.",Map.of()));
        AccountAccess.Authenticated account;
        try{account=accounts.authenticate(request.username(),request.password());}
        catch(BadCredentialsException e){audit.append(null,Action.LOGIN_FAILURE,Resource.AUTH,null,null);throw e;}
        var user=account.user();
        var token=tokens.issue(user.id(),account.authVersion());
        audit.append(AuditService.actor(user),Action.LOGIN_SUCCESS,Resource.AUTH,user.id().toString(),null);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new LoginResponse(token.accessToken(),"Bearer",token.expiresAt(),user));
    }
    @GetMapping("/me")
    public ResponseEntity<AccountAccess.User> me(@AuthenticationPrincipal Jwt jwt) {
        var user=accounts.activeUser(UUID.fromString(jwt.getSubject()))
            .orElseThrow(()->new BadCredentialsException("Credenciais inválidas."));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(user);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ApiExceptionHandler.ApiError> invalidCredentials() {
        return ResponseEntity.status(401).cacheControl(CacheControl.noStore()).header("WWW-Authenticate","Bearer")
            .body(new ApiExceptionHandler.ApiError("UNAUTHORIZED","Credenciais inválidas.",Map.of()));
    }
}
