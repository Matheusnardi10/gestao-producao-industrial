package br.com.gestaoproducao.controller;
import br.com.gestaoproducao.audit.AuditService;
import br.com.gestaoproducao.audit.AuditService.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auditoria")
@Profile("postgres")
public class AuditController {
    private final AuditService audit;
    public AuditController(AuditService audit){this.audit=audit;}
    @GetMapping
    public ResponseEntity<Page> list(@RequestParam(required=false) Resource resource,@RequestParam(required=false) Action action,
        @RequestParam(required=false) String username,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="25") int size){
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(audit.query(resource,action,username,page,size));
    }
}
