package br.com.gestaoproducao.domain;

import java.time.*;
import java.util.List;

/** Immutable domain records. API enums use stable, language-independent codes. */
public final class Domain {
    private Domain() {}
    public interface Identified { String id(); }
    public enum CatalogStatus { ACTIVE, INACTIVE }
    public enum MachineStatus { OPERATING, STOPPED, MAINTENANCE }
    public enum Availability { AVAILABLE, IN_USE, UNAVAILABLE }
    public enum OrderStatus { PLANNED, IN_PROGRESS, PAUSED, COMPLETED, CANCELLED }
    public enum Priority { NORMAL, HIGH, URGENT }
    public enum Action { START, PAUSE, RESUME, FINISH, CANCEL }
    public enum Shift { FIRST, SECOND, THIRD }
    public enum ScrapCategory { DIMENSIONAL, FINISH, CRACK_DEFORMATION, MATERIAL, ASSEMBLY, OTHER }
    public enum MaintenanceType { PREVENTIVE, CORRECTIVE }
    public enum MaintenanceStatus { SCHEDULED, IN_PROGRESS, COMPLETED }
    public enum StopReason { MECHANICAL, ELECTRICAL, SETUP, MATERIAL_SHORTAGE, PLANNED_MAINTENANCE, OTHER }
    public enum StopKind { PLANNED, UNPLANNED }
    public record Sector(String id,String name,String description,CatalogStatus status) implements Identified {}
    public record Product(String id,String code,String name,String description,CatalogStatus status) implements Identified {}
    public record Operator(String id,String registration,String name,String sectorId,CatalogStatus status) implements Identified {}
    public record Machine(String id,String name,String sectorId,MachineStatus status,int capacity) implements Identified {}
    public record Event(String type,Instant timestamp,String detail,OrderStatus status) {}
    public record Order(String id,String productId,String machineId,int target,LocalDate due,Priority priority,OrderStatus status,List<Event> history) implements Identified {
        public Order { history=List.copyOf(history); }
    }
    public record Entry(String id,String orderId,LocalDate date,Shift shift,String operatorId,int good,int scrap,ScrapCategory scrapCategory,String reason) implements Identified {}
    public record Maintenance(String id,String machineId,MaintenanceType type,LocalDate date,String responsible,String description,MaintenanceStatus status) implements Identified {}
    public record Downtime(String id,String machineId,String orderId,StopReason reason,StopKind kind,String description,Instant startedAt,Instant endedAt) implements Identified {}
    public record Period(String id,String machineId,LocalDate date,Shift shift,Instant startAt,Instant endAt,double idealRate,Instant confirmedAt) implements Identified {}
    public record ProductionTotals(long good,long scrap,long produced,Double quality) {}
}
