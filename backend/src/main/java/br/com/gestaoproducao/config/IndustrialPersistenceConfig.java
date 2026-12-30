package br.com.gestaoproducao.config;

import br.com.gestaoproducao.domain.Domain.*;
import br.com.gestaoproducao.audit.AuditService;
import br.com.gestaoproducao.persistence.entity.*;
import br.com.gestaoproducao.persistence.repository.JpaRecordRepository;
import br.com.gestaoproducao.repository.*;
import br.com.gestaoproducao.service.IndustrialService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.aopalliance.intercept.MethodInterceptor;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.jpa.SharedEntityManagerCreator;
import org.springframework.orm.jpa.EntityManagerFactoryUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.Clock;
import java.util.function.*;

@Configuration
public class IndustrialPersistenceConfig {
    @Bean @Profile("!postgres")
    IndustrialStore memoryStore(){return new IndustrialStore();}

    @Bean @Profile("!postgres")
    IndustrialService memoryIndustrialService(IndustrialStore store,Clock clock){
        return new IndustrialService(store,clock);
    }

    @Bean @Profile("postgres")
    IndustrialStore postgresStore(EntityManagerFactory factory) {
        EntityManager em=SharedEntityManagerCreator.createSharedEntityManager(factory);
        return new IndustrialStore("postgres",
            repo(em,SectorEntity.class,SectorEntity::toDomain,SectorEntity::new),
            repo(em,ProductEntity.class,ProductEntity::toDomain,ProductEntity::new),
            repo(em,OperatorEntity.class,OperatorEntity::toDomain,d->new OperatorEntity(d,ref(em,SectorEntity.class,d.sectorId()))),
            repo(em,MachineEntity.class,MachineEntity::toDomain,d->new MachineEntity(d,ref(em,SectorEntity.class,d.sectorId()))),
            new JpaRecordRepository<Order,OrderEntity>(em,OrderEntity.class,OrderEntity::toDomain,(d,existing)->{
                var product=ref(em,ProductEntity.class,d.productId());
                var machine=ref(em,MachineEntity.class,d.machineId());
                if(existing==null)return new OrderEntity(d,product,machine);
                existing.update(d,product,machine);
                return existing;
            }),
            repo(em,EntryEntity.class,EntryEntity::toDomain,d->new EntryEntity(d,ref(em,OrderEntity.class,d.orderId()),ref(em,OperatorEntity.class,d.operatorId()))),
            repo(em,MaintenanceEntity.class,MaintenanceEntity::toDomain,d->new MaintenanceEntity(d,ref(em,MachineEntity.class,d.machineId()))),
            repo(em,DowntimeEntity.class,DowntimeEntity::toDomain,d->new DowntimeEntity(d,ref(em,MachineEntity.class,d.machineId()),ref(em,OrderEntity.class,d.orderId()))),
            repo(em,PeriodEntity.class,PeriodEntity::toDomain,d->new PeriodEntity(d,ref(em,MachineEntity.class,d.machineId())))
        );
    }
    private static <E> E ref(EntityManager em,Class<E> type,String id){
        return id==null?null:em.getReference(type,id);
    }
    private static <T extends Identified,E> RecordRepository<T> repo(EntityManager em,Class<E> type,Function<E,T> mapper,Function<T,E> factory) {
        return new JpaRecordRepository<>(em,type,mapper,(data,existing)->factory.apply(data));
    }

    /**
     * Serialize service requests with a transaction-scoped PostgreSQL advisory lock.
     * One operation (including the snapshot and related history changes) commits atomically.
     * Deliberately coarse-grained for this single-site portfolio application.
     */
    @Bean @Profile("postgres")
    IndustrialService postgresIndustrialService(IndustrialStore store,Clock clock,PlatformTransactionManager manager,JdbcTemplate jdbc,AuditService audit) {
        TransactionTemplate tx=new TransactionTemplate(manager);
        tx.setTimeout(30);
        ProxyFactory proxy=new ProxyFactory(new IndustrialService(store,clock));
        proxy.setProxyTargetClass(true);
        proxy.addAdvice((MethodInterceptor) invocation -> {
            if(invocation.getMethod().getDeclaringClass()==Object.class) return invocation.proceed();
            try {
                return tx.execute(status -> {
                    jdbc.execute("SELECT pg_advisory_xact_lock(716480005)");
                    try {
                        var actor=audit.authorizeIndustrial(invocation.getMethod().getName(),invocation.getArguments());
                        Object result=invocation.proceed();
                        audit.industrial(actor,invocation.getMethod().getName(),invocation.getArguments(),result);
                        return result;
                    } catch(RuntimeException | Error e) { throw e; }
                    catch(Throwable e) { throw new IllegalStateException(e); }
                });
            } catch (RuntimeException e) {
                var translated=e instanceof jakarta.persistence.PersistenceException ? EntityManagerFactoryUtils.convertJpaAccessExceptionIfPossible(e) : null;
                throw translated==null?e:translated;
            }
        });
        return (IndustrialService)proxy.getProxy();
    }
}
