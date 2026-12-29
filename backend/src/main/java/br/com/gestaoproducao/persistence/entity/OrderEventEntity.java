package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="ordem_eventos")
public class OrderEventEntity {
    @Id
    @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="order_id", nullable=false)
    private OrderEntity order;

    @Column(name="sequence_no", nullable=false)
    private int sequence;

    @Column(name="event_type", length=60, nullable=false)
    private String type;

    @Column(name="event_at", nullable=false)
    private Instant timestamp;

    @Column(name="detail", length=2000, nullable=false)
    private String detail;

    @Enumerated(EnumType.STRING)
    @Column(name="status", length=20, nullable=false)
    private OrderStatus status;

    protected OrderEventEntity() {}

    OrderEventEntity(OrderEntity order, int sequence, Event event) {
        this.order = order;
        this.sequence = sequence;
        this.type = event.type();
        this.timestamp = event.timestamp();
        this.detail = event.detail();
        this.status = event.status();
    }

    public Event toDomain() {
        return new Event(type, timestamp, detail, status);
    }
}
