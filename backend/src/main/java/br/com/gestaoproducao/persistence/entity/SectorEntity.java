package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="setores")
public class SectorEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @Column(name="name", nullable=false, length=120)
    private String name;

    @Column(name="description", nullable=false, length=1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable=false, length=20)
    private CatalogStatus status;

    protected SectorEntity() {}

    public SectorEntity(Sector data) {
        this.id = data.id();
        this.name = data.name();
        this.description = data.description();
        this.status = data.status();
    }

    public String getId() { return id; }

    public Sector toDomain() {
        return new Sector(id, name, description, status);
    }
}
