package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="apuracoes")
public class PeriodEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="machine_id", nullable=false)
    private MachineEntity machine;

    @Column(name="period_date", nullable=false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(name="shift", nullable=false, length=20)
    private Shift shift;

    @Column(name="start_at", nullable=false)
    private Instant startAt;

    @Column(name="end_at", nullable=false)
    private Instant endAt;

    @Column(name="ideal_rate", nullable=false)
    private double idealRate;

    @Column(name="confirmed_at", nullable=false)
    private Instant confirmedAt;

    protected PeriodEntity() {}

    public PeriodEntity(Period data, MachineEntity machine) {
        this.id = data.id();
        this.machine = machine;
        this.date = data.date();
        this.shift = data.shift();
        this.startAt = data.startAt();
        this.endAt = data.endAt();
        this.idealRate = data.idealRate();
        this.confirmedAt = data.confirmedAt();
    }

    public String getId() { return id; }

    public Period toDomain() {
        return new Period(id, machine.getId(), date, shift, startAt, endAt, idealRate, confirmedAt);
    }
}
