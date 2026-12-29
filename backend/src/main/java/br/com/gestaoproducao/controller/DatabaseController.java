package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.service.DatabaseStatusService;
import br.com.gestaoproducao.service.SchemaStatusService;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Profile("postgres")
public class DatabaseController {
    private final DatabaseStatusService database;
    private final SchemaStatusService schema;
    public DatabaseController(DatabaseStatusService database, SchemaStatusService schema){this.database=database;this.schema=schema;}
    @GetMapping("/banco/esquema")
    public SchemaStatusService.SchemaStatus schema(){return schema.check();}
    @GetMapping("/banco")
    public DatabaseStatusService.DatabaseStatus status(){return database.check();}
}
