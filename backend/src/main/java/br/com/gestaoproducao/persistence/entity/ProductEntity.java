package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="produtos")
public class ProductEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @Column(name="code", nullable=false, length=60)
    private String code;

    @Column(name="name", nullable=false, length=120)
    private String name;

    @Column(name="description", nullable=false, length=1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable=false, length=20)
    private CatalogStatus status;

    protected ProductEntity() {}

    public ProductEntity(Product data) {
        this.id = data.id();
        this.code = data.code();
        this.name = data.name();
        this.description = data.description();
        this.status = data.status();
    }

    public String getId() { return id; }

    public Product toDomain() {
        return new Product(id, code, name, description, status);
    }
}
