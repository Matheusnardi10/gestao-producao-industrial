package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="paradas")
public class DowntimeEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="machine_id", nullable=false)
    private MachineEntity machine;

    @ManyToOne(fetch=FetchType.LAZY, optional=true)
    @JoinColumn(name="order_id", nullable=true)
    private OrderEntity order;

    @Enumerated(EnumType.STRING)
    @Column(name="reason", nullable=false, length=30)
    private StopReason reason;

    @Enumerated(EnumType.STRING)
    @Column(name="kind", nullable=false, length=20)
    private StopKind kind;

    @Column(name="description", nullable=false, length=1000)
    private String description;

    @Column(name="started_at", nullable=false)
    private Instant startedAt;

    @Column(name="ended_at", nullable=true)
    private Instant endedAt;

    protected DowntimeEntity() {}

    public DowntimeEntity(Downtime data, MachineEntity machine, OrderEntity order) {
        this.id = data.id();
        this.machine = machine;
        this.order = order;
        this.reason = data.reason();
        this.kind = data.kind();
        this.description = data.description();
        this.startedAt = data.startedAt();
        this.endedAt = data.endedAt();
    }

    public String getId() { return id; }

    public Downtime toDomain() {
        return new Downtime(id, machine.getId(), order == null ? null : order.getId(), reason, kind, description, startedAt, endedAt);
    }
}
