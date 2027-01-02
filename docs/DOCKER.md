# Execução em containers (Docker Compose)

Opção local adicional. A execução tradicional do README continua disponível. O Compose cria **outro banco** em um volume gerenciado; não altera nem importa automaticamente o PostgreSQL instalado no Windows.

## 1. Pré-requisitos e configuração

Instale e inicie Docker Desktop com engine Linux (WSL 2 no Windows). Confira:

```powershell
docker version
docker compose version
```

Pare o Angular anterior (Ctrl+C) se utilizar a porta 4200. Não é necessário desinstalar ou parar o PostgreSQL do Windows: o banco do Compose não publica a porta 5432. Na raiz do projeto:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\configurar-docker.ps1
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

O script gera credenciais aleatórias diferentes para o administrador do banco, usuário JDBC, JWT e administrador da aplicação; não sobrescreve um .env existente. Guarde a senha inicial exibida e nunca compartilhe .env. Se a porta 4200 estiver ocupada, gere a configuração inicialmente com `-Porta 4201` ou edite APP_HTTP_PORT no .env existente.

Abra http://localhost:4200 (ou a porta configurada), entre como `admin` usando a senha gerada. A primeira inicialização pode demorar por causa dos downloads e builds. O Flyway aplica V1–V4 automaticamente. Após confirmar o login, altere a senha do administrador em Usuários. Depois execute:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\configurar-docker.ps1 -ConcluirBootstrap
docker compose up -d backend frontend
```

Isso desativa o bootstrap e limpa a senha inicial do .env, sem alterar a conta no banco. A chave JWT continua a mesma. A API não é publicada diretamente; o Angular é servido pelo Nginx e usa /api no mesmo endereço. Somente o frontend está acessível, em 127.0.0.1. O PostgreSQL 18 usa volume em /var/lib/postgresql, acima da pasta PGDATA versionada.

## 2. Comandos do dia a dia

| Comando | Uso |
|---|---|
| `docker compose up -d` | Iniciar os serviços em segundo plano |
| `docker compose up -d --build` | Recompilar e iniciar após atualizar o código |
| `docker compose ps` | Conferir status e healthchecks |
| `docker compose logs -f backend` | Acompanhar logs (Ctrl+C sai dos logs) |
| `docker compose restart backend` | Reiniciar somente a API |
| `docker compose stop` | Parar, mantendo containers e volume |
| `docker compose down` | Remover containers/rede, mantendo o volume |

**Não execute `docker compose down -v`** se quiser preservar seus dados. A alteração de DB_PASSWORD/POSTGRES_PASSWORD no .env não muda senhas de um volume já inicializado. Não recrie .env existente para tentar corrigir login.

## 3. Banco existente e backup

Você pode continuar usando o sistema instalado normalmente com seu banco anterior. Se quiser migrar para o Compose, faça uma cópia lógica e restaure em um volume novo, **antes de iniciar o backend**, não misture bancos.

1. Pare o backend local para evitar novas gravações. Com o PostgreSQL Windows ativo, faça a cópia (a senha do usuário JDBC será solicitada):

```powershell
$env:Path += ';C:\Program Files\PostgreSQL\18\bin'
pg_dump -h localhost -U gestao_industrial_app -d gestao_producao_industrial -Fc --no-owner --no-acl -f "$env:USERPROFILE\gestao-industrial.dump"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar backup; não prossiga.' }
```

2. Em instalação Docker ainda não inicializada, gere a configuração sem bootstrap (`-SemBootstrap`). Se já existe .env, **não sobrescreva**; mantenha o ambiente Docker existente e procure orientação para restaurar numa instância nova.
3. Suba somente o banco Docker e confirme que está healthy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\configurar-docker.ps1 -SemBootstrap
docker compose up -d db
docker compose ps
docker compose exec db psql -U postgres -d gestao_producao_industrial -c "\dt public.*"
```

Prossiga somente se nenhuma tabela de aplicação existir. Copie e restaure de forma transacional; se houver erro, não inicie a API:

```powershell
docker compose cp "$env:USERPROFILE\gestao-industrial.dump" db:/tmp/gestao-industrial.dump
docker compose exec db pg_restore -U postgres --role=gestao_industrial_app --no-owner --no-acl --single-transaction --exit-on-error -d gestao_producao_industrial /tmp/gestao-industrial.dump
if ($LASTEXITCODE -ne 0) { throw 'Falha na restauração; não prossiga.' }
docker compose exec db rm /tmp/gestao-industrial.dump
docker compose up -d --build
```

Entre com a conta e senha do sistema original. Compare cadastros, ordens e auditoria antes de usar o novo banco. A cópia contém dados e hashes de senhas: mantenha fora do repositório. O banco Windows original continua intacto. Não restaure sobre tabelas existentes.

## 4. Diagnóstico

- `docker compose logs db backend frontend` para investigar reinícios ou erros.
- HTTP de saúde: `Invoke-RestMethod http://localhost:4200/api/saude`; espere status UP e storage postgres.
- Recarregue uma rota protegida no navegador: o Nginx deve servir o Angular e redirecionar ao login (JWT mantido somente em memória).
- Após criar um registro, execute `docker compose down` seguido de `docker compose up -d`; confirme a persistência.

Este ambiente é **local de demonstração**, não uma implantação pública. As credenciais do .env podem ser vistas por quem tem acesso administrativo ao Docker; não há HTTPS ou gestão externa de segredos. O limite de login compartilha a origem do proxy. Não exponha as portas externamente.
