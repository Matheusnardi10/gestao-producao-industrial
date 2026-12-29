package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="operadores")
public class OperatorEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @Column(name="registration", nullable=false, length=60)
    private String registration;

    @Column(name="name", nullable=false, length=120)
    private String name;

    @ManyToOne(fetch=FetchType.LAZY, optional=true)
    @JoinColumn(name="sector_id", nullable=true)
    private SectorEntity sector;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable=false, length=20)
    private CatalogStatus status;

    protected OperatorEntity() {}

    public OperatorEntity(Operator data, SectorEntity sector) {
        this.id = data.id();
        this.registration = data.registration();
        this.name = data.name();
        this.sector = sector;
        this.status = data.status();
    }

    public String getId() { return id; }

    public Operator toDomain() {
        return new Operator(id, registration, name, sector == null ? null : sector.getId(), status);
    }
}
