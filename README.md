# Sistema de Gestão de Produção Industrial

> **Status: em desenvolvimento ativo** — versão 0.9.0 (etapa 09, passo 9.1).
> Projeto de portfólio em evolução. Ainda não indicado para uso em operação industrial real.

Sistema demonstrativo de acompanhamento de operações industriais, sem marca comercial. A API REST independente utiliza Java 21 e Spring Boot 3.5. O perfil postgres utiliza PostgreSQL, Flyway e JPA para persistir as operações da API. O frontend Angular consome a API no modo PostgreSQL e oferece uma demonstração local explicitamente separada.

## Roadmap

- [x] Etapa 01 — Estrutura inicial e identidade visual
- [x] Etapa 02 — Dashboard, detalhes e experiência do usuário
- [x] Etapa 03 — Cadastros de produtos, setores e operadores
- [x] Etapa 04 — Regras de negócio e controle de produção
- [x] Etapa 05 — Controle de paradas e qualidade
- [x] Etapa 06 — Indicadores industriais e OEE
- [x] Etapa 07 — Backend Java / Spring Boot
- [x] Etapa 08 — PostgreSQL e integração frontend/backend
- [ ] Etapa 09 — Autenticação, permissões e segurança
  - [x] 9.1 — Estrutura de usuários e perfis / administrador inicial
  - [ ] 9.2 — Autenticação e proteção de rotas da API
  - [ ] 9.3 — Login e sessão no Angular
  - [ ] 9.4 — Administração de usuários e aplicação das permissões
  - [ ] 9.5 — Testes integrados de segurança
- [ ] Etapa 10 — Testes finais, Docker, CI/CD e documentação

## Funcionalidades

- **Visão geral:** produção, qualidade, refugo e máquinas disponíveis; gráfico diário com filtro de hoje, 7 ou 30 dias; situação das máquinas, progresso das ordens e manutenções pendentes.
- **Máquinas:** cadastro, edição, exclusão, busca, filtro por status, setor e capacidade de peças por hora.
- **Ordens de produção:** produto, máquina, quantidade planejada, prazo, prioridade e status; progresso calculado a partir de peças aprovadas.
- **Apontamentos:** ordem, data, turno, operador, peças aprovadas, rejeitadas, classificação e motivo do refugo.
- **Manutenção:** intervenções preventivas/corretivas, data, responsável, descrição e status.
- **Persistência real:** no modo PostgreSQL, alterações são enviadas à API REST; a demonstração local usa localStorage e possui botão para restaurar exemplos. A exclusão de máquinas e ordens vinculadas é bloqueada para preservar as referências.

## Etapa 09 — Passo 9.1: usuários e perfis de acesso

A migração `V2__criar_usuarios_e_perfis.sql` adiciona duas tabelas sem modificar a V1 nem os registros industriais existentes:

- `perfis_acesso`: quatro perfis de referência, ADMIN (Administrador), SUPERVISOR (Supervisor), OPERATOR (Operador) e VIEWER (Consulta).
- `usuarios`: UUID, login único normalizado em minúsculas, nome, hash BCrypt, perfil obrigatório, estado ativo e datas de criação/atualização. Cada usuário tem um perfil neste estágio. O cadastro de operadores industriais continua separado dos usuários de acesso.

O administrador inicial não é criado pela migração e não existe senha padrão. A criação é local, opt-in, transacional e serializada; se já houver qualquer usuário, a operação não cria outro nem altera suas credenciais. O algoritmo BCrypt usa custo 12 e salt aleatório, com mínimo de 12 caracteres e máximo de 72 bytes UTF-8. Nunca registre ou envie senhas ou hashes; o script abaixo lê a senha interativamente. Use uma senha exclusiva, diferente da senha do PostgreSQL. A aplicação usa Spring Security Crypto apenas para hash de senha.

**Limite desta entrega:** os perfis são uma base de dados para a etapa de autenticação, não permissões efetivamente aplicadas. Ainda não existe login, JWT, endpoint de usuários, autenticação ou autorização. A API industrial continua aberta no loopback e não deve ser exposta à rede externa. A demonstração em memória continua independente e não possui usuários. Não use este sistema em produção.

### Atualizar e validar no Windows

1. Pare Angular e backend com Ctrl+C. Preserve a pasta `.git` e o banco atual. Recomenda-se um backup (fora da pasta do repositório) antes de qualquer migração:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h localhost -U gestao_industrial_app -d gestao_producao_industrial -Fc -f "$env:USERPROFILE\gestao-industrial-antes-v2.dump"
```

2. Na pasta `backend`, execute os testes com PostgreSQL, sem ativar o administrador inicial:

```powershell
$env:DB_URL = 'jdbc:postgresql://localhost:5432/gestao_producao_industrial'
$env:DB_USER = 'gestao_industrial_app'
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Senha do banco' -AsSecureString)).Password
$env:RUN_POSTGRES_TESTS = 'true'
Remove-Item Env:APP_ADMIN_BOOTSTRAP, Env:APP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
mvn clean test
```

O Flyway aplica V2 automaticamente, preservando a V1. Os testes de escrita são revertidos. Recomenda-se um banco de testes dedicado; não execute em produção. Sem a variável RUN_POSTGRES_TESTS, os testes PostgreSQL são ignorados.

3. Após os testes, inicialize a API com o administrador inicial, somente uma vez:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'postgres'
$env:APP_ADMIN_BOOTSTRAP = 'true'
$env:APP_ADMIN_USERNAME = 'admin'
$env:APP_ADMIN_NAME = 'Administrador'
$env:APP_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Crie a senha do administrador do sistema' -AsSecureString)).Password
mvn spring-boot:run
```

Aguarde a mensagem de administrador criado ou provisionamento ignorado caso já existam usuários. Em outro terminal, confira `Invoke-RestMethod http://localhost:8080/api/banco/esquema`: migração `"2"`, 12 tabelas (além do histórico do Flyway), `missing: []`.

4. No psql, conectado ao banco como `gestao_industrial_app`, execute consultas que **não mostram hashes nem senhas**:

```sql
SELECT code, name FROM perfis_acesso ORDER BY code;
SELECT username, name, role_code, active FROM usuarios ORDER BY username;
SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;
```

5. Pare a API com Ctrl+C, limpe as variáveis de provisionamento e reinicie normalmente, mantendo DB_PASSWORD e o perfil postgres no terminal:

```powershell
Remove-Item Env:APP_ADMIN_BOOTSTRAP, Env:APP_ADMIN_USERNAME, Env:APP_ADMIN_NAME, Env:APP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
mvn spring-boot:run
```

A conta permanece no banco e não é recriada. Feche o terminal ao terminar para limpar também a senha de conexão. Não salve credenciais no código, no README, em scripts versionados ou no GitHub.

### Validação do passo 9.1

- Java 21 / Maven: 29 testes aprovados (14 sem banco e 15 com PostgreSQL 18.6 real isolado), zero falhas, erros ou ignorados; `mvn clean package` finalizou com sucesso.
- Angular: 55 testes aprovados e compilação de produção concluída. Não houve alterações funcionais na interface além da versão.
- Atualização real: o JAR 0.8.0 aplicou V1 e cadastrou setores de exemplo em um banco isolado; V2 foi aplicada pela nova versão. Os mesmos registros e IDs de setor foram recuperados após a migração.
- Provisionamento: o banco não recebeu usuário por padrão; o primeiro administrador foi criado explicitamente, permaneceu após novo início sem provisionamento e não foi duplicado nem teve a senha substituída ao repetir o provisionamento com outra senha. Nenhuma rota pública de usuários foi implementada.
- O Flyway continua emitindo aviso de que PostgreSQL 18.6 é mais novo que sua versão oficialmente testada; essa migração e os testes passaram no PostgreSQL 18.6 isolado. O banco do usuário não foi acessado.

## Etapa 08 — Integração Angular, Java e PostgreSQL (histórico)

- [x] 8.1 — Instalação e verificação do PostgreSQL
- [x] 8.2 — Banco e usuário da aplicação
- [x] 8.3 — Conexão JDBC com HikariCP
- [x] 8.4 — Migração Flyway e entidades JPA/Hibernate
- [x] 8.5 — Persistência das operações e transações
- [x] 8.6 — Integração Angular/API

O perfil opcional `postgres` cria o esquema por Flyway e valida os mapeamentos com Hibernate (`ddl-auto=validate`). O perfil padrão continua disponível sem banco. **As operações industriais usam os repositórios JPA quando o perfil postgres está ativo.** Um bloqueio consultivo PostgreSQL limitado à transação serializa as operações industriais (inclusive snapshot) para manter regras cruzadas e histórico consistentes; cada operação é confirmada ou revertida como unidade. O perfil de memória continua independente. Não há importação do localStorage nem autenticação.

### Esquema criado

| Tabela | Vínculos principais |
|---|---|
| setores | Cadastro de setores |
| produtos | Cadastro com código único |
| operadores | Setor opcional |
| maquinas | Setor obrigatório |
| ordens_producao | Produto e máquina |
| ordem_eventos | Histórico ordenado da ordem |
| apontamentos | Ordem e operador |
| manutencoes | Máquina |
| paradas | Máquina e ordem opcional |
| apuracoes | Máquina, data e turno |

A migração `backend/src/main/resources/db/migration/V1__criar_estrutura_industrial.sql` cria chaves, restrições e índices. O Flyway controla as versões na tabela adicional `flyway_schema_history`; futuras mudanças devem usar novas migrações, sem editar uma migração já aplicada. Não há limpeza automática, recriação de tabelas existentes ou baseline automático. O banco deve ser dedicado a esta aplicação. As entidades ficam em `backend/src/main/java/br/com/gestaoproducao/persistence/entity/`. Os enums são armazenados como texto, datas como DATE e instantes como TIMESTAMP WITH TIME ZONE.

As restrições incluem quantidades válidas, referências existentes, unicidade de códigos/matrículas, uma ordem em produção por máquina, uma parada aberta, uma manutenção em execução por máquina e uma apuração por turno/data/máquina. A ordem de uma parada, quando informada, deve pertencer à mesma máquina. Regras cruzadas e temporais (ex.: sobreposição de períodos, meta acumulada, disponibilidade e transições) ainda são responsabilidade do serviço; a integração transacional agora protege essas regras nos serviços. Não se deve modificar tabelas diretamente por SQL fora do fluxo da API.

### Banco e usuário

Crie o usuário `gestao_industrial_app` e o banco `gestao_producao_industrial` com esse usuário como proprietário. Use uma senha forte e própria. Se já tiver criado ambos, **não repita** a criação. O padrão de URL é `jdbc:postgresql://localhost:5432/gestao_producao_industrial`.

### Aplicar a migração e testar no Windows

Pare o backend anterior com Ctrl+C e, na raiz do projeto, abra PowerShell:

```powershell
cd backend
$env:DB_URL = 'jdbc:postgresql://localhost:5432/gestao_producao_industrial'
$env:DB_USER = 'gestao_industrial_app'
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Senha do banco' -AsSecureString)).Password
$env:RUN_POSTGRES_TESTS = 'true'
mvn clean test
```

A senha fica apenas no ambiente do processo/terminal e não é escrita nos arquivos nem no histórico do comando. Sem `RUN_POSTGRES_TESTS=true`, os testes que exigem conexão real são ignorados. Com a variável ativa, o Flyway cria o esquema na primeira execução; os testes de escrita usam transações revertidas, sem manter registros de teste. Os demais testes usam o perfil de memória.

Após os testes, no mesmo terminal:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'postgres'
mvn spring-boot:run
```

Abra `http://localhost:8080/api/banco`. Deve retornar `status: UP`, nome do banco, usuário, versão do PostgreSQL e `storage: postgres`. O campo storage descreve os registros industriais, e não o estado da conexão. A consulta usa `current_database()`, `current_user` e `current_setting('server_version')` do próprio PostgreSQL. O perfil falha na inicialização caso a conexão não possa ser estabelecida; a API não simula um resultado positivo.

Abra também `http://localhost:8080/api/banco/esquema`. Na versão atual, esperado: `status: UP`, `migration: "2"`, `tableCount: 12`, `missing: []` e `storage: postgres`. No psql conectado ao banco da aplicação, `\dt` mostra as doze tabelas e o histórico Flyway. A seguinte consulta confirma a versão aplicada:

```sql
SELECT version, description, success FROM flyway_schema_history;
```

### Teste de persistência (API direta, opcional)

O banco real começa sem dados de exemplo (`app.seed=false`). Para carregar exemplos deliberadamente em um banco totalmente vazio, defina `$env:APP_SEED = "true"` antes de iniciar. A criação inicial é atômica e não se repete em banco com registros. O Flyway V1 não foi alterado.

Em outro terminal PowerShell, com o backend no perfil postgres:

```powershell
$api = "http://localhost:8080/api"
$nome = "Teste persistencia " + [guid]::NewGuid().ToString("N")
$setor = Invoke-RestMethod "$api/setores" -Method Post -ContentType "application/json" -Body (@{name=$nome; description="Teste de reinicio"; status="ACTIVE"} | ConvertTo-Json)
$setor.id
```

Pare o backend com Ctrl+C e execute novamente `mvn spring-boot:run` no mesmo terminal, mantendo o perfil e as credenciais. No terminal que criou o setor:

```powershell
Invoke-RestMethod "$api/setores/$($setor.id)"
```

O mesmo ID e nome devem retornar. Para excluir somente esse registro de teste, ainda sem vínculos:

```powershell
Invoke-RestMethod "$api/setores/$($setor.id)" -Method Delete
```

O Angular acessa a API neste passo. Nenhum dado do navegador ou do antigo armazenamento em memória é importado automaticamente. A granularidade do bloqueio sacrifica paralelismo em favor de consistência nesta fase; paginar, otimizar consultas, revisar segurança e escalar concorrência são tarefas futuras.

Após finalizar (Ctrl+C), apague as variáveis da sessão ou feche o terminal:

```powershell
Remove-Item Env:DB_PASSWORD, Env:RUN_POSTGRES_TESTS, Env:SPRING_PROFILES_ACTIVE, Env:APP_SEED -ErrorAction SilentlyContinue
```

A API continua restrita a 127.0.0.1 e sem autenticação. Não utilize o usuário administrador postgres na aplicação. No passo 8.6, o backend estava em 0.8.0-SNAPSHOT e o Angular em 0.8.0; a versão atual é 0.9.0.

**Validação histórica do passo 8.3:** 12 testes Java aprovados com PostgreSQL 18.6 isolado (11 anteriores e 1 de conexão real). O JAR foi compilado, iniciado e testado via HTTP na rota /api/banco, além de /api/saude e /api/maquinas. Não foi executado contra o banco do usuário. O frontend não foi modificado neste passo.

**Validação histórica do passo 8.4:** `mvn clean package` com JDK 21 e PostgreSQL 18.6 isolado: 17 testes aprovados, sem erros ou falhas (11 anteriores e 6 com banco real). Foram verificadas criação da migração, leitura/escrita das entidades com reversão das transações de teste, integridade referencial, duplicidade e quantidade positiva. O JAR foi iniciado novamente e o Flyway não reaplicou a migração; as rotas /api/banco/esquema, /api/banco, /api/saude e /api/maquinas responderam. A versão do Flyway gerenciada pelo Spring Boot emite um aviso de que sua matriz testada termina no PostgreSQL 17; a migração e a suíte passaram no PostgreSQL 18.6 deste ambiente. A compatibilidade oficial deverá ser revisada antes de produção. Também foram executados os 50 testes Angular com sucesso e a compilação de produção. Nenhuma destas verificações usou o banco do usuário.

**Validação do passo 8.5:** 20 testes Java passaram (11 em memória e 9 com PostgreSQL 18.6 real isolado), sem falhas, erros ou testes ignorados. Foram verificadas operações com JPA nos nove recursos industriais, preservação da identidade dos eventos da ordem, exclusões, reversão transacional e respostas de estado. O JAR executável foi iniciado, um setor foi criado por HTTP, o JAR foi encerrado e reiniciado, e o mesmo registro foi recuperado pelo ID. O carregamento opt-in de exemplos também foi reiniciado sem duplicações. Os 50 testes Angular passaram e a compilação de produção foi concluída; não houve alteração no frontend. O aviso de compatibilidade oficial do Flyway com PostgreSQL 18.6 permanece; não impediu os testes. O banco usado nas verificações era isolado, não o banco local do usuário.

**Validação do passo 8.6:** 55 testes Angular aprovados (50 de regras existentes e 5 de contrato REST); compilação de produção bem-sucedida. Em Chromium com a API Java executável, proxy Angular e PostgreSQL 18.6 isolado, foram verificados cadastro/edição/exclusão de setor, recarga da página, cadastro de máquina, criação e início de ordem, registro de peças e refugo, abertura/encerramento de parada, retomada e conclusão, criação/remoção de apuração com UUID, troca explícita de modo, indisponibilidade simulada da API e recuperação, além de layout em 390 px sem rolagem horizontal. Nenhum dado local foi alterado pelas operações remotas. O backend desta etapa manteve o código aprovado nos 20 testes do passo 8.5. A validação de navegador não faz parte do comando npm test; o roteiro manual acima reproduz os fluxos principais.

## Novidades da etapa 7 — API REST Java (histórico)

- API Spring Boot em `backend/`, executada separadamente do Angular. Java 21, Maven, Spring Web, Bean Validation e JUnit/MockMvc.
- Arquitetura em camadas: `controller` (HTTP), `dto` (contratos de entrada), `service` (regras de negócio), `domain` (registros imutáveis) e `repository` (interfaces tipadas e implementação em memória).
- Endpoints de setores, produtos, operadores, máquinas, ordens, apontamentos, manutenções, paradas, apurações e indicadores industriais.
- Validação de cadastros, vínculos, status e quantidade; transições de ordens controladas, reserva exclusiva de máquina, pausa automática ligada a parada, histórico, bloqueio de exclusão de registros vinculados e OEE derivado das apurações.
- Erros HTTP padronizados: 400 (entrada inválida), 404 (registro inexistente), 409 (conflito de negócio); 201 para criação, 204 para exclusão.
- Dados demonstrativos próprios da API, sem persistência após reiniciar. As operações de escrita cruzadas são serializadas na mesma instância Java; transações reais, consistência em múltiplas instâncias e banco serão trabalhados na etapa 08.

### Pré-requisitos do backend

- **JDK 21** (não apenas JRE) e **Maven 3.9+** no PATH. Confira `java -version`, `javac -version` e `mvn -version`. Se `mvn` estiver usando outro Java, configure JAVA_HOME para seu JDK 21.
- Pela primeira vez, o Maven precisa de conexão para baixar as dependências. O frontend não depende do Maven.

Em um segundo terminal PowerShell do VS Code, a partir da pasta principal:

```powershell
cd backend
mvn clean test
mvn spring-boot:run
```

A API escuta apenas no loopback em `http://127.0.0.1:8080/api`. Em outro terminal, valide:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/saude
Invoke-RestMethod http://127.0.0.1:8080/api/maquinas
Invoke-RestMethod http://127.0.0.1:8080/api/ordens
```

Para empacotar e executar o JAR (alternativa ao spring-boot:run):

```powershell
mvn clean package
java -jar target/gestao-producao-industrial-api-0.9.0-SNAPSHOT.jar
```

Em outro terminal na raiz do projeto, `npm ci` (apenas após atualizar/baixar dependências) e `npm start` iniciam o frontend na porta 4200. Use o perfil postgres conforme as instruções abaixo para integrar as duas aplicações. Não exponha a API a outras redes: não há autenticação. Consulte [backend/README.md](backend/README.md) para os contratos e exemplos de testes.

## Novidades da etapa 6

- **Indicadores industriais / OEE:** nova tela com filtros de período, máquina e turno, cartões de disponibilidade, desempenho, qualidade e OEE, comparação de máquinas, distribuição do tempo, MTBF/MTTR e tabela de apurações com exportação CSV.
- **Apuração de turno:** cadastro de uma janela planejada de produção em um turno já encerrado, com capacidade ideal (peças/hora) registrada na apuração. A capacidade atual da máquina é sugerida, mas pode ser corrigida antes de salvar. Uma apuração por máquina, data e turno, sem sobreposição.
- Horários adotados para a demonstração: 1º turno 06h–14h, 2º turno 14h–22h, 3º turno 22h–06h do dia seguinte. O turno noturno é identificado pelo dia em que começa. A janela pode ser menor que o turno, mas deve ser contínua e estar dentro dele.
- O operador precisa confirmar que todas as peças apontadas no turno pertencem à janela planejada e que todas as interrupções foram registradas. Não há informação de horário individual dos apontamentos; o vínculo é por máquina, data e turno. A capacidade ideal é uniforme dentro de uma apuração; não há ciclo ideal por produto nesta etapa.
- Paradas que intersectam a janela são recortadas aos seus limites; intervalos sobrepostos são unidos sem duplicar minutos. Paradas planejadas e não planejadas dentro da janela contam como perda; o tempo que não foi programado para produzir deve estar fora dela. Intervalos internos não produtivos e calendários complexos ainda não são suportados.
- Apurações inconsistentes (por exemplo, desempenho superior a 100% ou parada em aberto no intervalo) são sinalizadas e excluídas do consolidado. Sem apuração, o OEE não é calculado. Turno confirmado com zero produção tem OEE zero, com qualidade indefinida.
- A apuração conserva o parâmetro de capacidade ideal; os indicadores são recalculados quando os registros vinculados mudam. Não é um fechamento contábil ou de auditoria imutável. Para corrigir a janela, remova a apuração e refaça-a; os apontamentos e paradas permanecem intactos.
- É possível acompanhar quantos conjuntos máquina/data/turno com apontamento ainda não têm apuração. Turnos sem qualquer registro conhecido não podem ser inferidos automaticamente. As horas consolidadas são horas-máquina, e não horas corridas de fábrica.

### Fórmulas e interpretação

| Indicador | Fórmula (minutos e peças) |
|---|---|
| Tempo de operação estimado | Tempo planejado − união das paradas recortadas |
| Disponibilidade | Tempo de operação / tempo planejado × 100 |
| Desempenho | (Peças produzidas × 60 / capacidade ideal em peças/h) / tempo de operação × 100 |
| Qualidade individual | Peças boas / peças produzidas × 100 |
| OEE | (Peças boas × 60 / capacidade ideal) / tempo planejado × 100 |
| MTBF estimado | Tempo de operação observado / número de falhas iniciadas na janela |
| MTTR estimado | Soma da duração integral de falhas encerradas / quantidade de falhas encerradas |

O OEE também corresponde a disponibilidade × desempenho × qualidade (fatores decimais), quando os três fatores estão definidos. Consolidação usa somas de minutos (tempo ideal bom / planejado), não média simples de porcentagens. A qualidade consolidada é tempo ideal de peças boas / tempo ideal de todas as peças, para preservar a relação entre fatores com diferentes capacidades. MTBF e MTTR consideram somente falhas mecânicas/elétricas não planejadas iniciadas nas janelas válidas, com MTTR usando a duração integral dos eventos encerrados, mesmo que terminem depois da janela. São estimativas sobre a amostra observada; sem falhas ou reparos, não há média. Estados atuais da máquina e registros de manutenção sem duração não são convertidos em horas históricas.

**Exemplo:** 480 minutos planejados, 60 de parada, capacidade ideal de 60 peças/h, 420 peças produzidas e 360 boas: disponibilidade 87,5%, desempenho 100%, qualidade 85,714...%, OEE 75%.

### Teste manual

1. Abra Indicadores / OEE e escolha uma máquina; em ambiente recém-restaurado há apurações demonstrativas dos turnos anteriores.
2. Para dados migrados, escolha Apurar turno e uma máquina, data anterior e turno com apontamentos. Confirme os horários e a capacidade ideal; marque a cobertura somente se todos os registros forem conhecidos.
3. Salve, verifique as métricas e tente cadastrar o mesmo turno novamente (deve ser bloqueado).
4. Filtre a máquina e exporte o CSV. Atualize a página e confirme a persistência.
5. Remova uma apuração de teste e confirme que os apontamentos e paradas continuam disponíveis. Se não houver apuração, os indicadores ficam indisponíveis.

### Migração para a etapa 6

No mesmo navegador, perfil e endereço/porta, a versão prioriza `industrial-demo-v6` e migra de `industrial-demo-v5`, `industrial-demo-v4`, `industrial-demo-v3` ou `industrial-demo-v1`. Os dados históricos são preservados e não recebem tempos planejados inventados; o usuário deve apurar os turnos. As apurações fictícias só são geradas em uma instalação sem dados ou ao restaurar o exemplo (o que apaga as alterações locais). As chaves antigas não são sobrescritas. O horário adotado é o local do navegador; mantenha o mesmo fuso para os registros.

## Novidades da etapa 5

- **Paradas de máquinas:** registro de início e encerramento com data/hora local, descrição, motivo padronizado e tipo (planejada ou não planejada), duração atualizada a cada segundo e filtros de equipamento, situação e motivo.
- Ao iniciar uma parada, a ordem ativa vinculada é pausada automaticamente. Uma parada aberta bloqueia novos apontamentos e início/retomada de ordens na máquina, mesmo que seu estado físico seja Operando.
- Uma única parada aberta por máquina. Se houver conflito legado de várias ordens ativas, é necessário resolvê-lo antes de iniciar a parada. O fim não altera o estado físico nem retoma automaticamente a ordem; a retomada é manual.
- Histórico de paradas preservado: não é possível apagar registros de parada nem máquinas vinculadas. Lançamentos são feitos no horário atual do dispositivo, sem lançamento retroativo nesta etapa.
- **Qualidade:** classificação obrigatória para novos apontamentos com refugo, além do motivo textual. Análise por período, produto e máquina, contagem de peças boas/rejeitadas, taxa de qualidade e distribuição por categoria com participação e percentual acumulado (Pareto).
- Os indicadores de paradas somam os tempos por máquina, inclusive quando diferentes máquinas param simultaneamente. Os cartões de paradas consideram máquina/motivo filtrados, independentemente do filtro de situação. Não representam horas de fábrica nem disponibilidade OEE.
- Dashboard com atalhos de paradas abertas e análise de qualidade; os detalhes da máquina dão acesso ao histórico filtrado de paradas.

### Migração para a etapa 5

No mesmo navegador, perfil e endereço/porta, a versão 0.5.0 prioriza `industrial-demo-v5` e migra de `industrial-demo-v4`, `industrial-demo-v3` ou `industrial-demo-v1`. As chaves anteriores permanecem intactas. Os motivos históricos que correspondem exatamente a uma categoria (ignorando caixa e acentos) são classificados; demais registros com refugo recebem “Não classificado” e preservam o motivo original. Não são criadas paradas históricas na migração; os exemplos de parada aparecem somente ao iniciar sem dados ou restaurar os exemplos.

## Novidades da etapa 4

- Fluxo explícito de ordens: planejada, em produção, pausada, concluída e cancelada.
- Início e retomada exigem máquina com situação Operando, nenhuma manutenção em execução e nenhuma outra ordem em produção.
- Pausa e cancelamento exigem motivo. Pausa libera a máquina. Conclusão exige atingir a meta de aprovadas e libera a reserva da ordem; cancelamento preserva os apontamentos.
- Apontamentos somente durante uma ordem em produção sem conflito de máquina. O operador deve estar cadastrado e ativo para novos vínculos. A quantidade aprovada acumulada não pode aumentar além da meta; refugos não contam para atingir a meta. Para ordens antigas já acima da meta, correções que não aumentam o excedente são permitidas.
- Datas não podem ser futuras nem anteriores ao início registrado nesta versão. Não são inventadas datas de início para registros importados.
- Produto e máquina não podem mudar após iniciar a ordem ou registrar produção; a meta pode ser ajustada, mas não para menos do que já foi aprovado. Ordens finalizadas bloqueiam edição e exclusão da ordem e de seus apontamentos.
- Só é possível excluir uma ordem ainda planejada, sem apontamentos. Apontamentos de ordens em produção podem ser corrigidos ou excluídos, registrando os eventos.
- Bloqueio de indisponibilização da máquina ou início de manutenção enquanto houver ordem em produção. Manutenções em execução também impedem início/retomada. Não há alteração automática do status físico da máquina ao terminar uma manutenção.
- Histórico de operações da ordem com eventos de criação, importação, edição, início, pausa, retomada, conclusão, cancelamento e registro/edição/exclusão de apontamentos.
- Disponibilidade da máquina no dashboard e listagem: Disponível (operacional, sem reserva), Em uso (operacional, com ordem ativa) ou Indisponível (parada, manutenção ou manutenção em execução).
- Histórico local é demonstrativo: data/hora do dispositivo, sem identificação de usuário ou garantia de inviolabilidade, não substitui auditoria de produção.

### Fluxo de produção

```mermaid
stateDiagram-v2
    [*] --> Planejada
    Planejada --> EmProducao: Iniciar / máquina disponível
    EmProducao --> Pausada: Pausar / motivo
    Pausada --> EmProducao: Retomar / máquina disponível
    EmProducao --> Concluida: Meta atingida
    Pausada --> Concluida: Meta atingida
    Planejada --> Cancelada: Motivo
    EmProducao --> Cancelada: Motivo
    Pausada --> Cancelada: Motivo
    Concluida --> [*]
    Cancelada --> [*]
    state "Em produção" as EmProducao
    state "Concluída" as Concluida
```

### Teste rápido

1. Abra **Máquinas**, filtre por Disponível e escolha uma máquina.
2. Crie uma ordem com produto e máquina escolhidos; ela aparecerá como planejada.
3. Clique no nome do produto para acessar os detalhes e iniciar produção.
4. Registre aprovadas e refugos pelo botão **Novo apontamento**. Tente exceder a meta para verificar o bloqueio.
5. Pause com um motivo, retome e conclua após atingir a meta. Consulte o histórico.
6. A máquina ficará disponível novamente se estiver operacional e sem manutenção em execução.

### Migração para a etapa 4

No mesmo navegador, perfil e endereço/porta, a versão lê primeiro seus dados de `industrial-demo-v3` (se existirem) ou migra a versão anterior `industrial-demo-v1`. A etapa 4 grava em `industrial-demo-v4`. As chaves antigas permanecem intactas. Ordens importadas recebem apenas um evento de importação no horário real da migração, sem reconstruir um histórico que não existia. Se existirem ordens antigas simultâneas na mesma máquina, os novos apontamentos ficam bloqueados até resolver o conflito (pausar ou encerrar as ordens excedentes). Não há sincronização reversa com versões anteriores.

## Novidades da etapa 3

- **Setores:** nome, descrição, situação, contagem de máquinas e operadores vinculados.
- **Produtos:** código interno único, nome, descrição, situação e contagem de ordens associadas.
- **Operadores:** matrícula única, nome, setor principal opcional, situação e contagem de apontamentos associados.
- Máquinas agora referenciam `sectorId`; ordens referenciam `productId`; apontamentos referenciam `operatorId`. Os nomes são resolvidos pelo cadastro ao exibir os registros.
- Inativação preserva registros existentes, mas impede novas associações ao cadastro inativo. Exclusão é bloqueada quando há registros dependentes.
- Código de produto, matrícula e nome de setor possuem validação de duplicidade (ignorando caixa, acentos e espaços nas extremidades). Produtos e operadores podem ter nomes iguais quando possuem códigos/matrículas distintos.
- Contagens clicáveis abrem listas filtradas. Todos os cadastros têm busca, filtros, paginação, edição, exclusão de registros sem vínculos e exportação CSV.
- O setor do operador é informativo nesta etapa; não restringe os apontamentos a uma máquina/setor. A regra de alocação de operadores e os fluxos de status ficarão para as próximas etapas.

### Compatibilidade com a etapa 1 e 2

Na etapa 3, ao abrir pela primeira vez **no mesmo navegador, perfil e endereço/porta**, o sistema lê a chave anterior `industrial-demo-v1`, cria os cadastros a partir dos nomes já existentes e grava os novos dados em `industrial-demo-v3`. Os IDs, quantidades, datas, ordens, máquinas, apontamentos e registros de manutenção são mantidos. Os códigos e matrículas importados são IDs provisórios, editáveis, e o setor principal de operadores importados fica sem definição para evitar suposições. A versão anterior não é alterada; alterações posteriores na etapa 3 não são sincronizadas de volta. Nomes de cadastros passam a refletir a informação atual, não um histórico de renomeações. Não há sincronização entre computadores.

### Relacionamentos do modelo

```mermaid
erDiagram
    SECTOR ||--o{ MACHINE : agrupa
    SECTOR o|--o{ OPERATOR : setor_principal
    PRODUCT ||--o{ ORDER : item
    MACHINE ||--o{ ORDER : executa
    ORDER ||--o{ ENTRY : recebe
    OPERATOR ||--o{ ENTRY : registra
    MACHINE ||--o{ MAINTENANCE : recebe
```

## Novidades da etapa 2

- Dashboard com alertas clicáveis para ordens atrasadas, ordens que vencem hoje, máquinas paradas e manutenções atrasadas.
- Detalhes de cada ordem: meta, aprovadas, saldo, refugos, qualidade, vínculo com máquina e histórico de apontamentos.
- Detalhes de cada máquina: capacidade, situação, ordens vinculadas e histórico de manutenção.
- Ações contextuais: criar um apontamento diretamente de uma ordem ou uma manutenção diretamente de uma máquina, com vínculo preenchido.
- Filtros de setor, máquina, ordem, prazo, status e intervalo de datas (conforme a tela), ordenação e paginação.
- Exportação CSV (UTF-8, ponto e vírgula) de todos os registros que correspondem aos filtros, não apenas da página visível. Textos com prefixos interpretáveis como fórmulas são protegidos.
- Tabelas transformadas em cartões em telas pequenas; navegação e formulários responsivos.
- Na etapa 2, o armazenamento da etapa 1 foi mantido; a etapa 3 possui migração própria descrita acima.

### Experimente

1. Clique no alerta de máquinas paradas para abrir a listagem filtrada.
2. Clique no nome de uma máquina para abrir o histórico.
3. Abra uma ordem e clique em **Novo apontamento**. Preencha os dados; ao retornar à ordem, o progresso e o histórico terão sido atualizados.
4. Filtre a listagem de apontamentos por uma ordem e exporte o CSV. A exportação contém o conjunto filtrado inteiro.
5. Em uma tela de celular, as linhas das tabelas são apresentadas em cartões.

As datas e alertas usam o dia local do dispositivo. Uma ordem concluída não fica atrasada; uma manutenção concluída não gera pendência. A etapa 4 passa a registrar os horários das transições realizadas nela; não há horários históricos para ordens importadas.

## Requisitos

- Node.js 24 LTS (recomendado), ou Node.js 22.18+ da linha 22.
- npm (incluído com Node.js).
- Visual Studio Code.

Não é necessário instalar Angular CLI globalmente. Java 21, Maven e PostgreSQL são necessários para o modo integrado; a demonstração local funciona sem backend. Não há arquivo .env obrigatório.

## Executar no Windows

Extraia o ZIP, preserve a pasta .git se estiver atualizando um projeto Git e abra `gestao-producao-industrial` no VS Code.

**Terminal 1 — backend:**

```powershell
cd backend
$env:DB_URL = 'jdbc:postgresql://localhost:5432/gestao_producao_industrial'
$env:DB_USER = 'gestao_industrial_app'
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Senha do banco' -AsSecureString)).Password
$env:SPRING_PROFILES_ACTIVE = 'postgres'
mvn spring-boot:run
```

**Terminal 2 — frontend (raiz do projeto):**

```powershell
npm ci
npm start
```

Use npm ci na primeira execução ou após mudanças nas dependências. Abra <http://localhost:4200>. O cabeçalho deve indicar **PostgreSQL conectado**. O proxy de desenvolvimento (`proxy.conf.json`) encaminha `/api/**` para a API local na porta 8080; nenhuma credencial do PostgreSQL é enviada pelo frontend. Para uma implantação futura, será necessário configurar o mesmo roteamento em um servidor reverso/proxy de produção e implementar autenticação e permissões.

### Teste integrado

1. Abra Setores e confirme que os mesmos registros aparecem em `http://localhost:8080/api/setores`.
2. Crie um setor novo pela interface e compare o ID na API; edite a descrição, atualize o navegador e confirme a persistência.
3. Cadastre produto, operador e máquina, crie uma ordem, inicie a produção, aponte peças e registre/encerre uma parada. Retome a ordem quando permitido. Consulte o histórico.
4. Cadastre uma apuração de turno encerrado e remova-a; os registros de origem devem permanecer.
5. Encerre o backend e clique em Atualizar dados da API. A interface deve mostrar um erro de conexão, sem salvar automaticamente em localStorage. Reinicie o backend e clique em Tentar novamente.

O modo padrão exige `storage: postgres` em /api/saude. O menu lateral permite alternar explicitamente para **Usar demonstração local**, preservando os dados locais anteriores. Voltar para PostgreSQL não importa dados fictícios. Os IDs e o histórico da API são gerados pelo servidor; os códigos de enum REST são traduzidos para português pelo adaptador. A interface usa snapshot e atualiza os dados depois de cada escrita confirmada. O botão de atualização permite buscar alterações externas; não há sincronização em tempo real.

**Limitações do passo:** o snapshot contém todos os registros, sem paginação no servidor. Gráficos e indicadores continuam calculados no Angular a partir do snapshot, usando a mesma regra de turnos do backend (configure o computador/navegador no fuso America/Sao_Paulo). A API não possui autenticação; não exponha o servidor Angular ou o backend à rede, nem à internet. 

Se a política do PowerShell impedir npm.ps1, use npm.cmd ci e npm.cmd start. Para encerrar, pressione Ctrl+C em ambos os terminais. A senha nunca deve ser versionada.

## Testes e compilação

```powershell
npm test
npm run build
```

Os testes verificam cálculos, datas, consistência dos dados, migração, referências, duplicidade, inativação e bloqueio de exclusão. A compilação gera arquivos estáticos em `dist/gestao-producao-industrial/browser`.

## Estrutura

```text
src/
  app/
    app.component.ts         Menu lateral e estrutura principal
    dashboard.component.ts   Indicadores e gráficos
    records.component.ts     Telas de gestão, filtros e formulários
    detail.component.ts      Detalhes e históricos vinculados
    stops.component.ts       Controle de paradas
    quality.component.ts     Análise de refugos e Pareto
    indicators.component.ts  Apuração de turnos e indicadores OEE
    data.service.ts          Estado, modo local e operações assíncronas
    api.service.ts           Cliente HTTP e verificação de conexão
    api-contract.ts          Tradução de contratos e enums REST
    models.ts                Tipos, migração, referências e cálculos
    icons.ts                 Ícones Lucide
  main.ts                    Inicialização, rotas e locale pt-BR
  styles.css                 Layout responsivo
  index.html
tests/
  models.test.ts             Testes da regra de negócio do Angular
  api-contract.test.ts       Testes de contratos e IDs REST
backend/
  pom.xml                    Configuração Maven / Spring Boot
  src/main/java/             Domain, DTOs, Repository, Service, Controller
  src/main/resources/        Configuração da API e migrações Flyway
  src/test/                  Testes de serviço e HTTP
  README.md                  Contratos REST, enums e exemplos PowerShell
```

Angular 20, TypeScript, roteamento Angular Router, signals e formulários Angular; gráficos desenhados com CSS. O modo integrado consome a API Java local com HttpClient e proxy de desenvolvimento. Nenhuma API externa é necessária.

## Regras dos indicadores

- Produção = aprovadas + rejeitadas.
- Qualidade = aprovadas / produção × 100, quando há produção.
- Progresso de uma ordem = aprovadas vinculadas / quantidade planejada × 100. A barra visual é limitada a 100%; o percentual pode ultrapassar 100% se houver registros antigos acima da meta. Novos apontamentos não podem aumentar o excedente.
- O filtro de período se aplica aos apontamentos, não aos estados atuais das máquinas/ordens/manutenções.
- Os dados fictícios do Angular são gerados com base na data local ao iniciar sem dados ou restaurar o exemplo.
- OEE é exibido apenas nas apurações válidas, com tempos e capacidade ideal informados. Não é um indicador de chão de fábrica validado por sensores.

## Limites da etapa

- O modo local conserva os dados fictícios no navegador. O modo PostgreSQL compartilha dados por API, mas não atualiza outras sessões em tempo real.
- Status físico das máquinas e manutenção são atualizados manualmente, com validações; ordens usam o fluxo de status implementado na etapa 4.
- A interface não é um sistema de produção industrial pronto para uso empresarial.
- Próximas etapas: autenticação e permissões, relatórios e testes finais.

## Publicar no GitHub

Crie um repositório vazio no GitHub chamado `gestao-producao-industrial` e, na pasta do projeto, execute:

```powershell
git init
git add .
git commit -m "feat: primeira versão da gestão de produção industrial"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/gestao-producao-industrial.git
git push -u origin main
```

Para atualizar um repositório já criado, mantenha a pasta oculta `.git` do seu projeto, copie os arquivos da nova versão para dentro da mesma pasta e execute:

```powershell
git status
git add .
git commit -m "feat: integra Angular à API e ao PostgreSQL"
git push
```

O .gitignore exclui dependências instaladas, cache e build. Mantenha package-lock.json no repositório para reproduzir a instalação.

## Validação da versão 0.7.0 (histórico)

A suíte Angular preserva os 50 testes da etapa 06. Consulte a documentação do backend para os testes Java e HTTP.

### Backend

- Java 21 e Maven 3.9.12: `mvn clean package` finalizou com sucesso.
- 11 testes JUnit aprovados (8 de serviço e 3 de integração HTTP com MockMvc), sem falhas ou erros.
- JAR executável iniciado e verificado por HTTP real: saúde, exemplos, snapshot, abertura de parada, resposta 409 ao tentar retomar, encerramento, retomada e relatório sem apuração.
- Testes automatizados não exigem PostgreSQL nem autenticação.

### Frontend

- Compilação de produção validada com Node.js 24.
- Testes de regras de negócio: 50 aprovados.
- Verificação em Chromium: acesso pelo dashboard e menu, apuração com confirmação, duplicidade, filtros, CSV, remoção, persistência, migração v5 → v6 e layout em 390 px.
- Os 39 testes automatizados de regras de negócio anteriores continuam passando; 11 verificações específicas de OEE foram acrescentadas. A regressão no Chromium do fluxo de paradas, retomada de ordens, refugo, qualidade e migração antiga também passou.
- O teste de navegador foi executado no ambiente de desenvolvimento do projeto. A suíte entregue em `tests/` é a de regras de negócio; não requer navegador.
- O npm pode emitir avisos de depreciação de dependências transitivas e do pacote de ícones. A compilação não apresentou erros. Uma atualização e auditoria de dependências deve preceder a publicação em produção.

