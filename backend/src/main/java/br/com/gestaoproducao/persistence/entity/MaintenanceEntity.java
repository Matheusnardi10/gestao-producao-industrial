package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="manutencoes")
public class MaintenanceEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="machine_id", nullable=false)
    private MachineEntity machine;

    @Enumerated(EnumType.STRING)
    @Column(name="type", nullable=false, length=20)
    private MaintenanceType type;

    @Column(name="maintenance_date", nullable=false)
    private LocalDate date;

    @Column(name="responsible", nullable=false, length=120)
    private String responsible;

    @Column(name="description", nullable=false, length=1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable=false, length=20)
    private MaintenanceStatus status;

    protected MaintenanceEntity() {}

    public MaintenanceEntity(Maintenance data, MachineEntity machine) {
        this.id = data.id();
        this.machine = machine;
        this.type = data.type();
        this.date = data.date();
        this.responsible = data.responsible();
        this.description = data.description();
        this.status = data.status();
    }

    public String getId() { return id; }

    public Maintenance toDomain() {
        return new Maintenance(id, machine.getId(), type, date, responsible, description, status);
    }
}
