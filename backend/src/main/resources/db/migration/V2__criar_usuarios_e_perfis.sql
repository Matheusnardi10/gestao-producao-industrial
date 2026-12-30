-- Etapa 9.1: estrutura de acesso, sem credenciais padrão ou alterações nas tabelas industriais.
CREATE TABLE perfis_acesso (
    code varchar(20) PRIMARY KEY CHECK (code IN ('ADMIN','SUPERVISOR','OPERATOR','VIEWER')),
    name varchar(120) NOT NULL CHECK (btrim(name) <> '')
);

INSERT INTO perfis_acesso(code,name) VALUES
    ('ADMIN','Administrador'),
    ('SUPERVISOR','Supervisor'),
    ('OPERATOR','Operador'),
    ('VIEWER','Consulta');

CREATE TABLE usuarios (
    id uuid PRIMARY KEY,
    username varchar(64) NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,63}$'),
    name varchar(120) NOT NULL CHECK (btrim(name) <> ''),
    password_hash varchar(60) NOT NULL
        CHECK (password_hash ~ '^[$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$'),
    role_code varchar(20) NOT NULL REFERENCES perfis_acesso(code),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (updated_at >= created_at)
);
CREATE INDEX ix_usuarios_role ON usuarios(role_code);
