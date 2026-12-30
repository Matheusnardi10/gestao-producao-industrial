package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.security.JwtTokens;
import br.com.gestaoproducao.security.UserAdministration;
import br.com.gestaoproducao.security.UserAdministration.Account;
import br.com.gestaoproducao.security.UserAdministration.Role;
import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
@Profile("postgres")
public class UsersController {
    private final UserAdministration users;
    public UsersController(UserAdministration users){this.users=users;}
    public record Create(String username,String name,Role role,String password){
        @Override public String toString(){return "CreateUser[redacted]";}
    }
    public record Update(String name,Role role,Boolean active){}
    public record Password(String password){
        @Override public String toString(){return "ResetPassword[redacted]";}
    }
    private UUID actor(Jwt token){return UUID.fromString(token.getSubject());}
    @GetMapping
    public ResponseEntity<List<Account>> list(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(users.list());}
    @PostMapping
    public ResponseEntity<Account> create(@AuthenticationPrincipal Jwt token,@RequestBody Create request){
        return ResponseEntity.status(201).cacheControl(CacheControl.noStore()).body(users.create(actor(token),JwtTokens.version(token),request.username(),request.name(),request.role(),request.password()));
    }
    @PutMapping("/{id}")
    public ResponseEntity<Account> update(@AuthenticationPrincipal Jwt token,@PathVariable UUID id,@RequestBody Update request){
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(users.update(actor(token),JwtTokens.version(token),id,request.name(),request.role(),request.active()));
    }
    @PutMapping("/{id}/senha")
    public ResponseEntity<Void> password(@AuthenticationPrincipal Jwt token,@PathVariable UUID id,@RequestBody Password request){
        users.resetPassword(actor(token),JwtTokens.version(token),id,request.password());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
