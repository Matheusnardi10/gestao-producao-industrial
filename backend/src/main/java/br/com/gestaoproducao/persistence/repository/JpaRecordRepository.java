package br.com.gestaoproducao.persistence.repository;

import br.com.gestaoproducao.domain.Domain.Identified;
import br.com.gestaoproducao.repository.RecordRepository;
import jakarta.persistence.EntityManager;
import java.util.*;
import java.util.function.*;

/** All methods run within the transaction opened around the industrial service. */
public final class JpaRecordRepository<T extends Identified,E> implements RecordRepository<T> {
    private final EntityManager em;
    private final Class<E> entityType;
    private final Function<E,T> toDomain;
    private final BiFunction<T,E,E> write;

    public JpaRecordRepository(EntityManager em, Class<E> entityType, Function<E,T> toDomain, BiFunction<T,E,E> write) {
        this.em=em; this.entityType=entityType; this.toDomain=toDomain; this.write=write;
    }
    public List<T> findAll() {
        return em.createQuery("select e from "+entityType.getSimpleName()+" e order by e.id",entityType)
            .getResultList().stream().map(toDomain).toList();
    }
    public Optional<T> findById(String id) {
        return Optional.ofNullable(em.find(entityType,id)).map(toDomain);
    }
    public T save(T record) {
        E existing=em.find(entityType,record.id());
        E entity=write.apply(record,existing);
        if(existing==null)em.persist(entity);
        else if(entity!=existing)entity=em.merge(entity);
        em.flush();
        return toDomain.apply(entity);
    }
    public void delete(String id) {
        E entity=em.find(entityType,id);
        if(entity!=null) { em.remove(entity); em.flush(); }
    }
}
