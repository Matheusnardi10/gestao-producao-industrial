# Sistema de Gestão de Produção Industrial

**Status: em desenvolvimento ativo | Versão 0.9.3**

Projeto de portfólio full stack para acompanhar processos industriais, organizar recursos produtivos e analisar indicadores operacionais. O sistema não possui marca comercial e foi desenvolvido para fins de estudo e demonstração; ainda não é destinado à operação industrial real.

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

A aplicação possui interface responsiva e dois modos independentes: PostgreSQL, com autenticação e persistência via API, e demonstração local, com dados fictícios no navegador. A demonstração não altera nem importa dados do banco.

## Tecnologias

- **Frontend:** Angular 20, TypeScript, RxJS, CSS e Lucide.
- **Backend:** Java 21, Spring Boot 3.5.11, Spring Security, JWT, REST, JPA/Hibernate e JDBC.
- **Banco de dados:** PostgreSQL, migrações Flyway (V1: estrutura industrial; V2: usuários e perfis; V3: versão de autenticação).
- **Testes:** Node.js Test Runner, JUnit 5 e Spring MockMvc; integração opcional com PostgreSQL.
- **Ferramentas:** Maven, npm, Git e VS Code.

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
├── proxy.conf.json
├── angular.json
├── package.json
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
| Diagnósticos do banco | Sim | Não | Não | Não |

O backend verifica o usuário ativo, perfil atual e versão de autenticação em cada requisição protegida. As senhas são armazenadas com BCrypt (custo 12); nunca são retornadas pela API. O JWT HS256 tem duração máxima de 30 minutos e permanece somente em memória no Angular. Recarregar a página exige novo login. Redefinir senha ou alterar o status de uma conta revoga os tokens anteriores; mudar o perfil altera imediatamente as permissões no servidor. O administrador não pode desativar nem rebaixar a própria conta. Não há exclusão definitiva de usuários.

## Executar localmente no Windows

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

### Validação da versão 0.9.3

- Frontend: 68 testes aprovados e compilação de produção bem-sucedida.
- Backend: 46 testes aprovados, sem falhas ou testes ignorados, em banco PostgreSQL 18.6 isolado; JAR gerado com sucesso.
- Migração V3 aplicada sobre uma base V2 de testes, sem recriar as tabelas existentes.
- Teste integrado em Chromium: cadastro e edição, bloqueio de acesso de Consulta, redefinição de senha, revogação de sessão, ativação/desativação, filtros, proteção do próprio administrador e apresentação em desktop e celular.

### Roteiro manual da versão atual

1. Entre como administrador e acesse **Usuários** no menu Administração.
2. Crie uma conta Consulta com senha de teste exclusiva; confira busca e filtros.
3. Saia e entre com a nova conta. A tela Usuários não deve aparecer; o acesso direto a /usuarios deve retornar à visão geral.
4. Entre novamente como administrador, altere o perfil ou redefina a senha da conta de teste.
5. Confirme que a senha antiga não funciona e que desativar a conta bloqueia o login; reative-a com o administrador.
6. Confira que os registros industriais anteriores permanecem disponíveis, inclusive após reiniciar o backend.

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
- [ ] Revisão integrada de segurança e testes de permissões (etapa 9.5).
- [ ] Auditoria, proteção contra tentativas repetidas e preparação para deploy.
- [ ] Docker, CI/CD e documentação final.

## Limitações atuais

Protótipo para ambiente local: sem recuperação autônoma de senha, refresh token, revogação no servidor após simples logout, TLS configurado ou auditoria completa. Sem integração com CLPs, sensores ou ERP. Não exponha o servidor na internet. Segredos são definidos por variáveis de ambiente e não devem ser incluídos no repositório.

## Autor

**Matheus Nardi** — estudante de Análise e Desenvolvimento de Sistemas.

[GitHub](https://github.com/Matheusnardi10)
