package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="maquinas")
public class MachineEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @Column(name="name", nullable=false, length=120)
    private String name;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="sector_id", nullable=false)
    private SectorEntity sector;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable=false, length=20)
    private MachineStatus status;

    @Column(name="capacity", nullable=false)
    private int capacity;

    protected MachineEntity() {}

    public MachineEntity(Machine data, SectorEntity sector) {
        this.id = data.id();
        this.name = data.name();
        this.sector = sector;
        this.status = data.status();
        this.capacity = data.capacity();
    }

    public String getId() { return id; }

    public Machine toDomain() {
        return new Machine(id, name, sector.getId(), status, capacity);
    }
}
