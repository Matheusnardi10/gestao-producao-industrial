# API REST — Gestão de Produção Industrial

**Em desenvolvimento — versão 0.9.4-SNAPSHOT.** Java 21, Spring Boot 3.5.11 e Maven. O perfil postgres usa Flyway, JPA e JDBC; o perfil padrão é uma demonstração independente em memória. Consulte o [README principal](../README.md) para configurar o banco, JWT e administrador inicial.

## Executar no Windows

Com JDK 21 e Maven instalados, abra um terminal no diretório backend:

```powershell
java -version
javac -version
mvn -version
mvn clean test
mvn spring-boot:run
```

A API fica em `http://127.0.0.1:8080/api`. Dados fictícios são inicializados por padrão somente no perfil de memória. No perfil postgres, `APP_SEED=true` é opcional e só preenche um banco inteiramente vazio. Para iniciar sem exemplos, use `mvn spring-boot:run "-Dspring-boot.run.arguments=--app.seed=false"`. O relógio usa America/Sao_Paulo e as datas/horários são JSON ISO-8601.

## Arquitetura

- **Controller:** valida solicitações HTTP e retorna JSON.
- **DTO:** records que aceitam apenas campos modificáveis; IDs, timestamps das paradas e histórico são definidos pelo servidor.
- **Service:** regras de domínio e coordenação entre repositórios; operações sincronizadas no modo memória; no perfil postgres um proxy de serviço envolve cada operação em uma transação e adquire um bloqueio consultivo PostgreSQL (liberado ao final da transação).
- **Domain:** records imutáveis, enums de código estável e histórico de eventos.
- **Repository:** interface tipada, implementação em memória e adaptador JPA genérico. O histórico da ordem é acrescentado sem recriar os eventos antigos.
- **Persistence/entity:** entidades JPA e relações, separadas dos contratos REST.
- **Flyway:** migrações SQL versionadas; Hibernate valida o esquema, sem gerar DDL.
- **Config:** inicialização de exemplos e relógio.

## Autenticação no perfil postgres

- POST /api/auth/login: recebe username/password, retorna accessToken, tokenType, expiresAt e user.
- GET /api/auth/me: retorna id, username, name e role da conta ativa atual.
- GET /api/saude: público. As demais rotas industriais exigem Bearer; /api/banco e /api/banco/esquema exigem ADMIN.
- JWT HS256, 30 minutos, chave aleatória de no mínimo 32 bytes em Base64 via APP_JWT_SECRET. Não há segredo padrão. Sem armazenamento de cookies ou sessão de servidor.
- 401 para token ausente/inválido ou conta inativa; 403 para permissões insuficientes. O perfil memória permanece uma demonstração separada, sem conexão com o banco.
- Consulte a tabela de permissões e os exemplos PowerShell no README principal. Os exemplos abaixo sem token se aplicam apenas à demonstração em memória, não ao PostgreSQL.
- V3 adiciona auth_version; redefinições de senha e alterações de atividade revogam tokens anteriores. Tokens sem a versão de autenticação são rejeitados.

### Administração (somente ADMIN, perfil postgres)

| Método | Rota | Entrada |
|---|---|---|
| GET | /api/usuarios | lista de contas sem credenciais |
| POST | /api/usuarios | username, name, role, password |
| PUT | /api/usuarios/{id} | name, role, active |
| PUT | /api/usuarios/{id}/senha | password |

O login é imutável e normalizado; a criação inicia a conta ativa. Não existe DELETE. O administrador não pode rebaixar/desativar a si mesmo. As mutações administrativas usam transação e bloqueio para revalidar a autoridade atual. Senhas de pelo menos 12 caracteres e até 72 bytes UTF-8. Respostas de contas: id, username, name, role, active, createdAt e updatedAt.

### Auditoria (somente ADMIN, perfil postgres)

`GET /api/auditoria?page=0&size=25&resource=SECTOR&action=CREATE&username=admin` retorna `{items,page,size,total}`. Os filtros são opcionais; username é o login exato. Page inicia em zero, size aceita 1–100. IDs de evento são texto para preservar valores bigint; cada evento contém id, occurredAt, actorId, actorUsername, actorRole, action, resource, resourceId e detail.

V4 cria auditoria. Mutações industriais e administrativas registram metadados na mesma transação, sem conteúdo integral dos registros, senhas ou tokens. Logins aceitos e recusados também geram eventos; falhas não armazenam o login tentado. Não existe endpoint de escrita/exclusão do histórico. O usuário proprietário do banco ainda pode alterar os dados fora da API.

Limite de login por processo: 5 tentativas por origem + login normalizado e 30 por origem em 60 segundos, inclusive acertos. O servidor usa a origem da conexão, não o cabeçalho X-Forwarded-For fornecido pelo cliente. Resposta 429 e Retry-After quando excedido. Sem persistência ou coordenação entre instâncias; reiniciar limpa os contadores. Não exponha a API publicamente em seu estado atual.

## Contratos REST

Prefixo de todas as rotas: `/api`.

| Recurso | GET | POST | PUT | DELETE |
|---|---|---|---|---|
| /setores | lista ou /{id} | cria | /{id} | /{id} |
| /produtos | lista ou /{id} | cria | /{id} | /{id} |
| /operadores | lista ou /{id} | cria | /{id} | /{id} |
| /maquinas | lista ou /{id} | cria | /{id} | /{id} |
| /ordens | lista ou /{id} | cria planejada | /{id} (parâmetros) | /{id} |
| /apontamentos | lista ou /{id} | cria | /{id} | /{id} |
| /manutencoes | lista ou /{id} | cria | /{id} | /{id} |
| /paradas | lista ou /{id} | abre | — | — |
| /apuracoes | lista ou /{id} | confirma turno | — | /{id} |

Rotas complementares:

- GET /banco — conexão real (somente perfil postgres).
- GET /banco/esquema — versão da migração (4) e as 13 tabelas industriais/de acesso (somente perfil postgres).
- GET /saude — estado, versão, modo de armazenamento.
- GET /snapshot — fotografia coerente dos registros industriais.
- GET /maquinas/{id}/disponibilidade — AVAILABLE, IN_USE ou UNAVAILABLE.
- GET /ordens/{id}/totais — quantidades e qualidade.
- POST /ordens/{id}/transicoes — ação de fluxo.
- POST /paradas/{id}/encerrar — encerra parada; retomada manual da ordem.
- GET /indicadores?machineId=...&from=2026-12-01&to=2026-12-29&shift=FIRST — filtros opcionais, resumo e apurações com OEE, disponibilidade, desempenho, qualidade, tempos e confiabilidade.

### Campos das solicitações

Para PUT, envie o mesmo conjunto de campos do POST. Os identificadores são retornados pela API e não possuem significado comercial. Os modelos de entrada são definidos em `dto/Requests.java`.

| Recurso | Campos |
|---|---|
| setor | name, description, status |
| produto | code, name, description, status |
| operador | registration, name, sectorId (opcional), status |
| máquina | name, sectorId, status, capacity (peças/h) |
| ordem | productId, machineId, target, due (YYYY-MM-DD), priority |
| transição | action, reason (obrigatório para pausa/cancelamento) |
| apontamento | orderId, date, shift, operatorId, good, scrap, scrapCategory, reason |
| manutenção | machineId, type, date, responsible, description, status |
| parada | machineId, reason, kind, description |
| apuração | machineId, date, shift, startAt, endAt (ISO-8601 com offset), idealRate, confirmed (true) |

Enums (códigos sensíveis à caixa):

- Catálogo: ACTIVE, INACTIVE.
- Máquina: OPERATING, STOPPED, MAINTENANCE.
- Prioridade: NORMAL, HIGH, URGENT.
- Estado da ordem (somente resposta): PLANNED, IN_PROGRESS, PAUSED, COMPLETED, CANCELLED.
- Ação: START, PAUSE, RESUME, FINISH, CANCEL.
- Turno: FIRST, SECOND, THIRD (06–14, 14–22, 22–06; data do início).
- Refugo: DIMENSIONAL, FINISH, CRACK_DEFORMATION, MATERIAL, ASSEMBLY, OTHER.
- Manutenção: PREVENTIVE, CORRECTIVE; status SCHEDULED, IN_PROGRESS, COMPLETED.
- Parada: MECHANICAL, ELECTRICAL, SETUP, MATERIAL_SHORTAGE, PLANNED_MAINTENANCE, OTHER; tipo PLANNED, UNPLANNED.

### Teste manual em PowerShell

Com os exemplos padrão carregados, em um terminal diferente:

```powershell
$api = "http://127.0.0.1:8080/api"
Invoke-RestMethod "$api/saude"
$ordem = Invoke-RestMethod "$api/ordens" | Where-Object { $_.status -eq "IN_PROGRESS" } | Select-Object -First 1
$ordem
$parada = Invoke-RestMethod "$api/paradas" -Method Post -ContentType "application/json" -Body (@{
    machineId = $ordem.machineId
    reason = "MECHANICAL"
    kind = "UNPLANNED"
    description = "Teste de parada"
} | ConvertTo-Json)
Invoke-RestMethod "$api/ordens/$($ordem.id)" # PAUSED
# Deve retornar HTTP 409 enquanto parada aberta:
try {
    Invoke-RestMethod "$api/ordens/$($ordem.id)/transicoes" -Method Post -ContentType "application/json" -Body '{"action":"RESUME"}'
} catch { $_.Exception.Message }
Invoke-RestMethod "$api/paradas/$($parada.id)/encerrar" -Method Post
Invoke-RestMethod "$api/ordens/$($ordem.id)/transicoes" -Method Post -ContentType "application/json" -Body '{"action":"RESUME"}'
Invoke-RestMethod "$api/indicadores"
```

O relatório OEE fica indisponível até existir apuração confirmada de turno encerrado. O exemplo não inventa tempos históricos. Consulte a seção de OEE no README da raiz. O cálculo utiliza as peças do turno, capacidade ideal informada, união de paradas recortadas e OEE ponderado pelo tempo; inconsistências são excluídas do resumo. MTBF/MTTR são estimativas sobre falhas mecânicas/elétricas não planejadas registradas.

Exemplo de erro JSON:

```json
{"code":"BUSINESS_CONFLICT","message":"Máquina indisponível ou ocupada.","fields":{}}
```

## Testes

`mvn clean test` executa testes de serviço e de integração HTTP com MockMvc. `mvn clean package` também produz o JAR executável. Os testes de integração carregam o contexto Spring sem dados de exemplo. O Mockito é configurado para usar subclass mock maker nos testes; eles não precisam de mock inline.

Com `RUN_POSTGRES_TESTS=true` e credenciais de um banco separado de testes, os testes opt-in verificam conexão, migração, mapeamentos, restrições SQL e serviços transacionais no PostgreSQL real. As escritas de teste são revertidas ao término de cada teste; a migração permanece aplicada.

## Limitações

- Persistência disponível somente com perfil postgres ativo. O bloqueio global prioriza consistência em um protótipo; consultas ainda não são paginadas e não há otimização de alto volume. A autenticação e permissões se aplicam ao modo PostgreSQL; ainda não há paginação no servidor. Não é API pronta para uso real. O servidor fica restrito a 127.0.0.1 por padrão.
- Os códigos de enum são independentes dos rótulos em português do Angular; o frontend utiliza mapeamento explícito, sem misturar os dados do localStorage automaticamente.
- Não é auditoria imutável nem garantia transacional distribuída; os dados são recalculados quando apontamentos alteram. Não há coleta de sensores, ciclo ideal por produto ou períodos planejados descontínuos.
