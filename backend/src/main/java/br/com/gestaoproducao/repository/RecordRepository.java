package br.com.gestaoproducao.repository;
import br.com.gestaoproducao.domain.Domain.Identified;
import java.util.*;
/** Persistence port; stage 08 will supply database-backed implementations. */
public interface RecordRepository<T extends Identified> {
    List<T> findAll();
    Optional<T> findById(String id);
    T save(T record);
    void delete(String id);
}
