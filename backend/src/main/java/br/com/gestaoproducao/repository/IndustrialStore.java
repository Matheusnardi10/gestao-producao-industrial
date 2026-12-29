package br.com.gestaoproducao.repository;
import br.com.gestaoproducao.domain.Domain.*;
import org.springframework.stereotype.Repository;

/** Separate typed repositories. The service serializes cross-repository operations in this process. */
@Repository
public class IndustrialStore {
    public final RecordRepository<Sector> sectors=new InMemoryRepository<>();
    public final RecordRepository<Product> products=new InMemoryRepository<>();
    public final RecordRepository<Operator> operators=new InMemoryRepository<>();
    public final RecordRepository<Machine> machines=new InMemoryRepository<>();
    public final RecordRepository<Order> orders=new InMemoryRepository<>();
    public final RecordRepository<Entry> entries=new InMemoryRepository<>();
    public final RecordRepository<Maintenance> maintenance=new InMemoryRepository<>();
    public final RecordRepository<Downtime> downtimes=new InMemoryRepository<>();
    public final RecordRepository<Period> periods=new InMemoryRepository<>();
}
