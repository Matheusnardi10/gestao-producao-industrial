-- Executed once on a new PostgreSQL data volume, as the bootstrap superuser.
-- The API role owns its database, but is not a cluster superuser.
\getenv app_password DB_PASSWORD
CREATE ROLE gestao_industrial_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';
ALTER DATABASE gestao_producao_industrial OWNER TO gestao_industrial_app;
