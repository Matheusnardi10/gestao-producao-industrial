# Sistema de Gestão de Produção Industrial

**Status: em desenvolvimento ativo | Versão 1.0.0 (portfólio local)**

Projeto de portfólio full stack para acompanhar processos industriais, organizar recursos produtivos e analisar indicadores operacionais. O sistema não possui marca comercial e foi desenvolvido para fins de estudo e demonstração; ainda não é destinado à operação industrial real.

[![CI - branch main](https://github.com/Matheusnardi10/gestao-producao-industrial/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Matheusnardi10/gestao-producao-industrial/actions/workflows/ci.yml)

## Visão geral do sistema

![Dashboard com produção, qualidade, disponibilidade de máquinas e alertas operacionais](docs/images/visao-geral.webp)

*Captura da versão 1.0.0 em ambiente demonstrativo, com dados fictícios.*

## Funcionalidades

| Módulo | Recursos |
|---|---|
| Dashboard | Produção diária, peças aprovadas e refugadas, situação das máquinas, alertas e filtros por período. |
| Cadastros | Setores, produtos, operadores e máquinas, com busca, filtros e validações. |
| Ordens de produção | Planejamento, início, pausa, retomada e conclusão, progresso e histórico. |
| Apontamentos | Registro por ordem, operador e turno, quantidades aprovadas e refugadas. |
| Paradas | Abertura e encerramento, motivos e impacto nas ordens. |
| Qualidade | Análise de refugos por motivo, período e recurso. |
| Indicadores / OEE | Disponibilidade, desempenho, qualidade, OEE, MTBF e MTTR estimados. |
| Manutenção | Controle de intervenções preventivas e corretivas. |
| Usuários | Cadastro, edição, perfis, ativação/desativação e redefinição de senhas pelo administrador. |
| Auditoria | Histórico de alterações e autenticação, com filtros e paginação, restrito ao administrador. |

A aplicação possui interface responsiva e dois modos independentes: PostgreSQL, com autenticação e persistência via API, e demonstração local, com dados fictícios no navegador. A demonstração não altera nem importa dados do banco.

## Capturas do sistema

As telas operacionais abaixo utilizam dados fictícios da demonstração local. As telas administrativas foram capturadas em um ambiente de teste conectado ao PostgreSQL.

| Produção e disponibilidade | Ordens de produção |
|---|---|
| ![Gráficos de produção, disponibilidade e manutenções](docs/images/dashboard-graficos.webp) | ![Ordens de produção, progresso, prioridade e prazos](docs/images/ordens-producao.webp) |
| **Máquinas** | **Indicadores industriais / OEE** |
| ![Cadastro de máquinas e disponibilidade operacional](docs/images/maquinas.webp) | ![OEE calculado para uma apuração de turno válida](docs/images/indicadores-oee.webp) |
| **Usuários e perfis** | **Auditoria** |
| ![Gerenciamento de usuários pelo administrador](docs/images/usuarios.webp) | ![Histórico de autenticação e operações](docs/images/auditoria.webp) |

### Autenticação

![Login e opção de demonstração local](docs/images/login.webp)

## Tecnologias

- **Frontend:** Angular 20.3.36 (CLI/build 20.3.43) na branch `main`, TypeScript, RxJS, CSS e Lucide. A atualização para Angular 21.2.28 (CLI/build 21.2.34) foi validada na branch `revisao-seguranca`, ainda não integrada à principal.
- **Backend:** Java 21, Spring Boot 3.5.16, Spring Security, JWT, REST, JPA/Hibernate e JDBC.
- **Banco de dados:** PostgreSQL, migrações Flyway (V1: estrutura industrial; V2: usuários e perfis; V3: versão de autenticação; V4: auditoria).
- **Testes:** Node.js Test Runner, JUnit 5 e Spring MockMvc; integração opcional com PostgreSQL.
- **Ferramentas:** Maven, npm, Git e VS Code; Docker Compose e GitHub Actions.

## Arquitetura

```text
Angular (localhost:4200)
    | HTTP / JSON / Bearer JWT
    | proxy de desenvolvimento
Spring Boot (127.0.0.1:8080)
    | Controller -> Service -> Repository / JPA / JDBC
PostgreSQL (localhost:5432)
    | Flyway: migrações versionadas
```

```text
gestao-producao-industrial/
├── src/app/            # Páginas, serviços, rotas, contratos e autenticação Angular
├── src/styles.css      # Estilos globais e responsividade
├── tests/              # Testes de regras industriais e contratos do frontend
├── backend/
│   ├── src/main/java/  # API, domínio, segurança e persistência
│   ├── src/main/resources/db/migration/
│   ├── src/test/java/  # Testes Java
│   └── pom.xml
├── .github/workflows/  # Integração contínua
├── docker/             # Configuração Nginx e PostgreSQL
├── docs/               # Guias de Docker e CI e capturas do sistema
├── scripts/            # Configuração e teste integrado
├── compose.yaml
├── proxy.conf.json
├── angular.json
├── package.json
├── CHANGELOG.md
└── README.md
```

Consulte a [documentação da API](backend/README.md) para endpoints e contratos de dados.

## Perfis de acesso

| Permissão | Administrador | Supervisor | Operador | Consulta |
|---|:---:|:---:|:---:|:---:|
| Consultar dados industriais | Sim | Sim | Sim | Sim |
| Criar apontamentos e abrir/encerrar paradas | Sim | Sim | Sim | Não |
| Demais operações de escrita industrial | Sim | Sim | Não | Não |
| Gerenciar usuários e redefinir senhas | Sim | Não | Não | Não |
| Consultar auditoria | Sim | Não | Não | Não |
| Diagnósticos do banco | Sim | Não | Não | Não |

O backend verifica o usuário ativo, perfil atual e versão de autenticação em cada requisição protegida. As senhas são armazenadas com BCrypt (custo 12); nunca são retornadas pela API. O JWT HS256 tem duração máxima de 30 minutos e permanece somente em memória no Angular. Recarregar a página exige novo login. Redefinir senha ou alterar o status de uma conta revoga os tokens anteriores; mudar o perfil altera imediatamente as permissões no servidor. O administrador não pode desativar nem rebaixar a própria conta. Não há exclusão definitiva de usuários.

### Auditoria e proteção de login

- O histórico registra data/hora, identificador e login do responsável, perfil, ação, módulo e ID do registro (quando aplicável). Registra metadados de mudanças de perfil/status e transições de ordens. As alterações bem-sucedidas de produção e usuários geram eventos na mesma transação da operação; falhas ou rollback não geram eventos de sucesso.
- A autenticação registra logins bem-sucedidos e credenciais recusadas (sem identificar o usuário tentado em falhas). Senhas, hashes, JWTs e conteúdo integral de requisições não são registrados. Tentativas já limitadas não geram novas linhas de auditoria.
- O histórico começa na V4; não reconstrói eventos anteriores. Consultas são paginadas e filtráveis. A API não oferece alteração ou exclusão dos eventos, mas o dono do banco pode modificá-los; não é um log inviolável. Não há política automática de retenção nesta versão.
- Em cada processo da API, o login limita a 5 tentativas por combinação de origem e nome de usuário normalizado e 30 por origem, em janela de 60 segundos. O limite conta tentativas bem-sucedidas e falhas com payload válido, independentemente da existência da conta. HTTP 429 informa o tempo de espera com Retry-After. O limite é em memória e reiniciar a API o reinicia; o proxy local compartilha a origem. Não é proteção distribuída ou pronta para exposição pública.

## Executar com Docker (opção recomendada para experimentar)

Docker Desktop + Compose permitem executar Angular, API Java e PostgreSQL em três containers. Na raiz, com Docker Desktop aberto:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\configurar-docker.ps1
docker compose up -d --build
```

Abra [http://localhost:4200](http://localhost:4200). O script cria um .env local com credenciais geradas; guarde a senha inicial. Após entrar, altere a senha e desative bootstrap, conforme [guia Docker](docs/DOCKER.md).

**Atenção:** o Docker cria um banco separado em volume persistente. O PostgreSQL do Windows não é alterado. Consulte o guia para migração opcional dos dados, comandos de manutenção e backup. Não use down -v se quiser preservar os dados.

## Executar localmente no Windows (sem Docker)

### Pré-requisitos

- Node.js 22.18+ (linha 22) ou 24+, npm e Git.
- JDK 21 e Maven 3.9+ no PATH.
- PostgreSQL instalado e ativo na porta 5432 (validado com 18.6).
- VS Code ou IDE equivalente.

### 1. Banco de dados (somente instalação nova)

Se o banco e usuário já existem, **pule esta etapa**. No psql, conectado como administrador PostgreSQL:

```sql
CREATE ROLE gestao_industrial_app LOGIN;
```

No prompt psql, execute `\password gestao_industrial_app` e escolha uma senha local. Depois:

```sql
CREATE DATABASE gestao_producao_industrial OWNER gestao_industrial_app;
```

O Flyway cria e atualiza as tabelas automaticamente. Não recrie o banco para atualizar a aplicação.

### 2. Backend — PowerShell

Na raiz do projeto, abra um terminal do VS Code:

```powershell
cd backend
$env:SPRING_PROFILES_ACTIVE = 'postgres'
$env:DB_URL = 'jdbc:postgresql://localhost:5432/gestao_producao_industrial'
$env:DB_USER = 'gestao_industrial_app'
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Senha do banco' -AsSecureString)).Password
$jwtBytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($jwtBytes)
$rng.Dispose()
$env:APP_JWT_SECRET = [Convert]::ToBase64String($jwtBytes)
Remove-Variable jwtBytes, rng
Remove-Item Env:APP_ADMIN_BOOTSTRAP, Env:APP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
```

**Somente se a tabela de usuários ainda estiver vazia**, configure o administrador inicial:

```powershell
$env:APP_ADMIN_BOOTSTRAP = 'true'
$env:APP_ADMIN_USERNAME = 'admin'
$env:APP_ADMIN_NAME = 'Administrador'
$env:APP_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Senha inicial (mínimo 12 caracteres)' -AsSecureString)).Password
```

Inicie:

```powershell
mvn spring-boot:run
```

Se já existe administrador, utilize sua senha atual; o provisionamento não sobrescreve contas. Depois do primeiro provisionamento, pare a API com Ctrl+C, execute `Remove-Item Env:APP_ADMIN_BOOTSTRAP, Env:APP_ADMIN_PASSWORD -ErrorAction SilentlyContinue` e reinicie. A API responde em `http://localhost:8080/api/saude`. Mantenha o terminal aberto. Cada novo terminal exige configurar novamente as variáveis; uma nova chave JWT invalida sessões anteriores.

### 3. Frontend — outro PowerShell

Na raiz do projeto (não no diretório backend):

```powershell
npm ci
npm start
```

Abra [http://localhost:4200](http://localhost:4200). Entre com a conta criada ou escolha demonstração local. Não use a senha do PostgreSQL na tela de login. `npm ci` é necessário na primeira instalação ou quando as dependências/lockfile mudarem, não a cada execução.

## Integração contínua

O workflow [CI - Gestão Industrial](.github/workflows/ci.yml) executa os testes e builds do frontend, do backend com PostgreSQL e o smoke test dos containers, incluindo persistência após recriação. Consulte o [guia CI](docs/CI.md). A sintaxe foi validada por actionlint, e o smoke test passou contra a aplicação nativa com PostgreSQL 18.6, incluindo reinício e persistência. A primeira execução da branch `main` foi aprovada no GitHub Actions (Angular, Java/PostgreSQL e Docker). A execução manual #2, realizada em 02/01/2027 na branch `revisao-seguranca`, commit `fe90d84`, também foi aprovada nos três jobs. Consulte a aba [Actions](https://github.com/Matheusnardi10/gestao-producao-industrial/actions) para o resultado de cada commit.

## Testes

Na raiz:

```powershell
npm test
npm run build
```

No diretório backend, com a API parada:

```powershell
mvn clean test
```

Para executar também os testes opt-in com PostgreSQL, use **um banco separado de testes**, configure DB_URL, DB_USER e DB_PASSWORD para esse banco e execute:

```powershell
$env:RUN_POSTGRES_TESTS = 'true'
mvn clean test
Remove-Item Env:RUN_POSTGRES_TESTS
```

Os testes utilizam transações revertidas, mas o Flyway aplica migrações no banco configurado. Nunca utilize um banco de produção. Os testes sem PostgreSQL não comprovam a persistência real.

### Validação da versão 1.0.0

- Frontend: 71 testes aprovados na versão inicial e novamente após a migração para Angular 21; build local concluído com sucesso.
- Backend: 52 testes aprovados na validação inicial, incluindo PostgreSQL 18.6 isolado e geração do JAR.
- As migrações V1–V4 foram preservadas; o Flyway emitia aviso de compatibilidade com PostgreSQL 18.6, apesar dos testes reais aprovados.
- Teste integrado inicial: login, permissões, auditoria e cadastro confirmados; setor, conta e histórico persistiram após reinício da API e do banco.
- Chromium: login, navegação, auditoria, dashboard, usuários, setores e responsividade em largura de 390 px aprovados na validação inicial.
- Docker Compose: os três serviços ficaram saudáveis no Windows; a persistência foi confirmada após reinício dos containers.
- GitHub Actions: execução #1 na `main` e execução #2 na `revisao-seguranca` aprovadas nos três jobs, incluindo build Angular, testes Java com PostgreSQL e integração e persistência em containers.

### Revisão de segurança em andamento

A branch `revisao-seguranca` migrou o frontend para Angular 21 e passou pelos 71 testes e pelo build local, além dos três jobs do GitHub Actions. A integração dessa atualização à branch principal continua pendente. A análise Docker Scout das imagens locais encontrou vulnerabilidades críticas e altas em dependências Java e pacotes das imagens de frontend, backend e PostgreSQL. A correção e revalidação desses alertas permanecem pendentes. Uma auditoria de dependências não substitui uma revisão de segurança completa.

A versão continua destinada a estudos e demonstração local, não a implantação pública ou operação industrial real.

### Roteiro manual da versão atual

1. Entre como administrador, confira os registros existentes e acesse **Auditoria**.
2. Crie ou altere um setor de teste. Confirme o registro em Auditoria e filtre por módulo, ação e login.
3. Crie uma conta Consulta de teste ou utilize a anterior; altere seu perfil, redefina sua senha ou status e consulte os eventos.
4. Entre como Consulta. As telas Usuários e Auditoria não devem aparecer; o acesso direto a /auditoria deve retornar à visão geral.
5. Com um usuário fictício inexistente, tente entrar cinco vezes com credenciais inválidas em menos de um minuto; a sexta tentativa deve retornar aviso de espera. Aguarde a janela terminar.
6. Volte à conta administrativa e confira os eventos de login. Reinicie o backend para verificar que o histórico permanece no PostgreSQL.

## Indicadores industriais

O OEE é calculado somente para apurações confirmadas de turnos encerrados. Considera peças produzidas, peças boas, capacidade ideal informada e união de paradas recortadas ao período.

- Disponibilidade = tempo de operação / tempo planejado.
- Desempenho = tempo ideal de produção / tempo de operação.
- Qualidade = peças boas / peças produzidas.
- OEE = disponibilidade × desempenho × qualidade, quando definidos.
- MTBF e MTTR são estimativas de falhas mecânicas/elétricas não planejadas.

A consolidação do OEE pondera o tempo planejado, não a média simples das porcentagens. Dados insuficientes não são substituídos por estimativas fictícias de duração.

## Roadmap

- [x] Interface responsiva e dashboard.
- [x] Cadastros, ordens, apontamentos e manutenção.
- [x] Controle de paradas, qualidade e indicadores OEE.
- [x] API Java, PostgreSQL, Flyway e integração Angular.
- [x] Autenticação JWT e gerenciamento de usuários (etapa 9.4).
- [x] Auditoria, limitação de tentativas de login e revisão integrada das permissões (etapa 9.5).
- [x] Arquivos Docker e Compose (etapa 10.1); execução local e persistência validadas.
- [x] CI com GitHub Actions (10.2); primeira execução remota aprovada na main.
- [x] Revisão final do escopo local (10.3), versão 1.0.0.
- [x] Capturas da interface e documentação de apresentação.
- [x] Migração para Angular 21 na branch de revisão com testes e build aprovados.
- [x] Validação da branch de revisão no GitHub Actions.
- [ ] Analisar e corrigir alertas de dependências Java, npm e imagens Docker.
- [ ] Integrar a atualização da branch `revisao-seguranca` à `main` após as verificações pendentes.
- [ ] Publicar release 1.0.0 de portfólio após revisão das pendências.
- [ ] Preparação para deploy seguro, TLS e auditoria de segurança completa.

## Limitações atuais

A revisão das vulnerabilidades apontadas pelo Docker Scout ainda não foi concluída. Protótipo para ambiente local: sem recuperação autônoma de senha, refresh token, revogação no servidor após simples logout, TLS configurado, limitação distribuída de login, retenção automática ou auditoria inviolável. Sem integração com CLPs, sensores ou ERP. Não exponha o servidor na internet. Segredos são definidos por variáveis de ambiente e não devem ser incluídos no repositório.

## Histórico de versões

Consulte o [CHANGELOG](CHANGELOG.md).

## Autor

**Matheus Nardi** — estudante de Análise e Desenvolvimento de Sistemas.

[GitHub](https://github.com/Matheusnardi10)
