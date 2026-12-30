-- Revoga sessões emitidas antes de uma troca de senha ou mudança de atividade.
ALTER TABLE usuarios ADD COLUMN auth_version bigint NOT NULL DEFAULT 0 CHECK (auth_version >= 0);
