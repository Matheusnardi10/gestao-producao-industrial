package br.com.gestaoproducao.repository;
import br.com.gestaoproducao.domain.Domain.*;

/** Persistence ports selected once for the active application profile. */
public class IndustrialStore {
    public final RecordRepository<Sector> sectors;
    public final RecordRepository<Product> products;
    public final RecordRepository<Operator> operators;
    public final RecordRepository<Machine> machines;
    public final RecordRepository<Order> orders;
    public final RecordRepository<Entry> entries;
    public final RecordRepository<Maintenance> maintenance;
    public final RecordRepository<Downtime> downtimes;
    public final RecordRepository<Period> periods;
    private final String storage;

    public IndustrialStore() {
        this("memory", new InMemoryRepository<>(), new InMemoryRepository<>(),
            new InMemoryRepository<>(), new InMemoryRepository<>(), new InMemoryRepository<>(),
            new InMemoryRepository<>(), new InMemoryRepository<>(), new InMemoryRepository<>(), new InMemoryRepository<>());
    }

    public IndustrialStore(String storage, RecordRepository<Sector> sectors, RecordRepository<Product> products,
            RecordRepository<Operator> operators, RecordRepository<Machine> machines, RecordRepository<Order> orders,
            RecordRepository<Entry> entries, RecordRepository<Maintenance> maintenance, RecordRepository<Downtime> downtimes,
            RecordRepository<Period> periods) {
        this.storage=storage; this.sectors=sectors; this.products=products; this.operators=operators;
        this.machines=machines; this.orders=orders; this.entries=entries; this.maintenance=maintenance;
        this.downtimes=downtimes; this.periods=periods;
    }
    public String storage(){return storage;}
}
