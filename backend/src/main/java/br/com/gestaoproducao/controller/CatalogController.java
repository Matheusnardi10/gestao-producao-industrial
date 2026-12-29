package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.dto.Requests.*;
import br.com.gestaoproducao.service.IndustrialService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class CatalogController {
    private final IndustrialService service;
    public CatalogController(IndustrialService service){this.service=service;}

    @GetMapping("/setores")
    public List<Sector> listSector(){return service.sectors();}
    @GetMapping("/setores/{id}")
    public Sector getSector(@PathVariable String id){return service.sector(id);}
    @PostMapping("/setores")
    @ResponseStatus(HttpStatus.CREATED)
    public Sector createSector(@Valid @RequestBody SectorInput input){return service.saveSector(null,input);}
    @PutMapping("/setores/{id}")
    public Sector updateSector(@PathVariable String id,@Valid @RequestBody SectorInput input){return service.saveSector(id,input);}
    @DeleteMapping("/setores/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSector(@PathVariable String id){service.deleteSector(id);}

    @GetMapping("/produtos")
    public List<Product> listProduct(){return service.products();}
    @GetMapping("/produtos/{id}")
    public Product getProduct(@PathVariable String id){return service.product(id);}
    @PostMapping("/produtos")
    @ResponseStatus(HttpStatus.CREATED)
    public Product createProduct(@Valid @RequestBody ProductInput input){return service.saveProduct(null,input);}
    @PutMapping("/produtos/{id}")
    public Product updateProduct(@PathVariable String id,@Valid @RequestBody ProductInput input){return service.saveProduct(id,input);}
    @DeleteMapping("/produtos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProduct(@PathVariable String id){service.deleteProduct(id);}

    @GetMapping("/operadores")
    public List<Operator> listOperator(){return service.operators();}
    @GetMapping("/operadores/{id}")
    public Operator getOperator(@PathVariable String id){return service.operator(id);}
    @PostMapping("/operadores")
    @ResponseStatus(HttpStatus.CREATED)
    public Operator createOperator(@Valid @RequestBody OperatorInput input){return service.saveOperator(null,input);}
    @PutMapping("/operadores/{id}")
    public Operator updateOperator(@PathVariable String id,@Valid @RequestBody OperatorInput input){return service.saveOperator(id,input);}
    @DeleteMapping("/operadores/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteOperator(@PathVariable String id){service.deleteOperator(id);}
}
