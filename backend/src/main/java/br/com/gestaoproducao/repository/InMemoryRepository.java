package br.com.gestaoproducao.repository;
import br.com.gestaoproducao.domain.Domain.Identified;
import java.util.*;
public final class InMemoryRepository<T extends Identified> implements RecordRepository<T> {
    private final Map<String,T> records = new LinkedHashMap<>();
    public synchronized List<T> findAll(){return List.copyOf(records.values());}
    public synchronized Optional<T> findById(String id){return Optional.ofNullable(records.get(id));}
    public synchronized T save(T record){records.put(record.id(),record);return record;}
    public synchronized void delete(String id){records.remove(id);}
}
