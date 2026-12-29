package br.com.gestaoproducao.persistence.entity;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;
import java.util.*;

@Entity
@Table(name="ordens_producao")
public class OrderEntity {
    @Id
    @Column(name="id", length=64, nullable=false)
    private String id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="product_id", nullable=false)
    private ProductEntity product;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="machine_id", nullable=false)
    private MachineEntity machine;

    @Column(name="target", nullable=false)
    private int target;

    @Column(name="due_date", nullable=false)
    private LocalDate due;

    @Enumerated(EnumType.STRING)
    @Column(name="priority", nullable=false, length=20)
    private Priority priority;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable=false, length=20)
    private OrderStatus status;

    @OneToMany(mappedBy="order", cascade=CascadeType.ALL, orphanRemoval=true)
    @OrderBy("sequence ASC")
    private List<OrderEventEntity> history = new ArrayList<>();

    protected OrderEntity() {}

    public OrderEntity(Order data, ProductEntity product, MachineEntity machine) {
        this.id = data.id();
        update(data, product, machine);
    }

    /** Existing event identities are preserved; only new events may be appended. */
    public void update(Order data, ProductEntity product, MachineEntity machine) {
        if (!id.equals(data.id())) throw new IllegalArgumentException("ID da ordem não pode mudar.");
        if (data.history().size() < history.size()) throw new IllegalArgumentException("Histórico não pode ser reduzido.");
        for (int i=0; i<history.size(); i++) {
            if (!history.get(i).toDomain().equals(data.history().get(i)))
                throw new IllegalArgumentException("Histórico existente não pode ser alterado.");
        }
        this.product=product;
        this.machine=machine;
        this.target=data.target();
        this.due=data.due();
        this.priority=data.priority();
        this.status=data.status();
        for (int i=history.size(); i<data.history().size(); i++) {
            history.add(new OrderEventEntity(this, i, data.history().get(i)));
        }
    }

    public String getId() { return id; }

    public Order toDomain() {
        return new Order(id, product.getId(), machine.getId(), target, due, priority, status, history.stream().map(OrderEventEntity::toDomain).toList());
    }
}
