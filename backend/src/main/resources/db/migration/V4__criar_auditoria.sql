-- Histórico de eventos a partir desta versão; sem retroalimentar eventos antigos.
CREATE TABLE auditoria (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    actor_id uuid,
    actor_username varchar(64),
    actor_role varchar(20),
    action varchar(32) NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE','TRANSITION','OPEN','CLOSE','RESET_PASSWORD','LOGIN_SUCCESS','LOGIN_FAILURE')),
    resource varchar(32) NOT NULL CHECK (resource IN ('SECTOR','PRODUCT','OPERATOR','MACHINE','ORDER','ENTRY','MAINTENANCE','DOWNTIME','PERIOD','USER','AUTH')),
    resource_id varchar(80),
    detail varchar(120),
    CHECK ((actor_id IS NULL AND actor_username IS NULL AND actor_role IS NULL) OR
           (actor_id IS NOT NULL AND actor_username IS NOT NULL AND actor_role IN ('ADMIN','SUPERVISOR','OPERATOR','VIEWER')))
);
CREATE INDEX ix_auditoria_data ON auditoria(occurred_at DESC,id DESC);
CREATE INDEX ix_auditoria_recurso ON auditoria(resource,occurred_at DESC,id DESC);
