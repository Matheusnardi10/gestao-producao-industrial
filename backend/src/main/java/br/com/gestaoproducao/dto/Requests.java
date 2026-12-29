package br.com.gestaoproducao.dto;

import br.com.gestaoproducao.domain.Domain.*;
import jakarta.validation.constraints.*;
import java.time.*;

/** Requests never accept record IDs, order status/history, or stop timestamps from clients. */
public final class Requests {
    private Requests() {}
    public record SectorInput(@NotBlank @Size(max=120) String name,@Size(max=1000) String description,@NotNull CatalogStatus status) {}
    public record ProductInput(@NotBlank @Size(max=60) String code,@NotBlank @Size(max=120) String name,@Size(max=1000) String description,@NotNull CatalogStatus status) {}
    public record OperatorInput(@NotBlank @Size(max=60) String registration,@NotBlank @Size(max=120) String name,String sectorId,@NotNull CatalogStatus status) {}
    public record MachineInput(@NotBlank @Size(max=120) String name,@NotBlank String sectorId,@NotNull MachineStatus status,@NotNull @Positive Integer capacity) {}
    public record OrderInput(@NotBlank String productId,@NotBlank String machineId,@NotNull @Positive Integer target,@NotNull LocalDate due,@NotNull Priority priority) {}
    public record TransitionInput(@NotNull Action action,@Size(max=1000) String reason) {}
    public record EntryInput(@NotBlank String orderId,@NotNull LocalDate date,@NotNull Shift shift,@NotBlank String operatorId,@NotNull @PositiveOrZero Integer good,@NotNull @PositiveOrZero Integer scrap,ScrapCategory scrapCategory,@Size(max=1000) String reason) {}
    public record MaintenanceInput(@NotBlank String machineId,@NotNull MaintenanceType type,@NotNull LocalDate date,@NotBlank @Size(max=120) String responsible,@NotBlank @Size(max=1000) String description,@NotNull MaintenanceStatus status) {}
    public record StopInput(@NotBlank String machineId,@NotNull StopReason reason,@NotNull StopKind kind,@NotBlank @Size(max=1000) String description) {}
    public record PeriodInput(@NotBlank String machineId,@NotNull LocalDate date,@NotNull Shift shift,@NotNull Instant startAt,@NotNull Instant endAt,@NotNull @Positive Double idealRate,@NotNull @AssertTrue Boolean confirmed) {}
}
