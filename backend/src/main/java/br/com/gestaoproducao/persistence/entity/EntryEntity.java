package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

@Entity
@Table(name="apontamentos")
public class EntryEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="order_id", nullable=false)
    private OrderEntity order;

    @Column(name="entry_date", nullable=false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(name="shift", nullable=false, length=20)
    private Shift shift;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="operator_id", nullable=false)
    private OperatorEntity operator;

    @Column(name="good", nullable=false)
    private int good;

    @Column(name="scrap", nullable=false)
    private int scrap;

    @Enumerated(EnumType.STRING)
    @Column(name="scrap_category", nullable=true, length=30)
    private ScrapCategory scrapCategory;

    @Column(name="reason", nullable=false, length=1000)
    private String reason;

    protected EntryEntity() {}

    public EntryEntity(Entry data, OrderEntity order, OperatorEntity operator) {
        this.id = data.id();
        this.order = order;
        this.date = data.date();
        this.shift = data.shift();
        this.operator = operator;
        this.good = data.good();
        this.scrap = data.scrap();
        this.scrapCategory = data.scrapCategory();
        this.reason = data.reason();
    }

    public String getId() { return id; }

    public Entry toDomain() {
        return new Entry(id, order.getId(), date, shift, operator.getId(), good, scrap, scrapCategory, reason);
    }
}
