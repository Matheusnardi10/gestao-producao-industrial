# API REST — Gestão de Produção Industrial

Primeira versão do backend (0.7.0), em desenvolvimento. Java 21, Spring Boot 3.5.11 e Maven. Sem PostgreSQL, autenticação, sincronização com Angular ou deploy público. As duas aplicações têm conjuntos de dados independentes. Todos os registros da API são perdidos ao reiniciá-la.

## Executar no Windows

Com JDK 21 e Maven instalados, abra um terminal no diretório backend:

```powershell
java -version
javac -version
mvn -version
mvn clean test
mvn spring-boot:run
```

A API fica em `http://127.0.0.1:8080/api`. Dados fictícios são inicializados por padrão. Para iniciar sem exemplos, use `mvn spring-boot:run "-Dspring-boot.run.arguments=--app.seed=false"`. O relógio usa America/Sao_Paulo e as datas/horários são JSON ISO-8601.

## Arquitetura

- **Controller:** valida solicitações HTTP e retorna JSON.
- **DTO:** records que aceitam apenas campos modificáveis; IDs, timestamps das paradas e histórico são definidos pelo servidor.
- **Service:** regras de domínio e coordenação entre repositórios; operações sincronizadas para evitar alterações concorrentes no mesmo processo.
- **Domain:** records imutáveis, enums de código estável e histórico de eventos.
- **Repository:** interface tipada e implementação em memória. A camada de persistência será substituída na etapa 08.
- **Config:** inicialização de exemplos e relógio.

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

- GET /saude — estado, versão, modo de armazenamento.
- GET /snapshot — fotografia coerente dos registros em memória.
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

`mvn clean test` executa testes de serviço e de integração HTTP com MockMvc. `mvn clean package` também produz o JAR executável. Os testes de integração carregam o contexto Spring sem dados de exemplo. Na validação da etapa, 11 testes passaram (8 de serviço e 3 HTTP), o JAR foi gerado e executado, e o smoke test HTTP confirmou o fluxo de parada/retomada e o relatório. O Mockito é configurado para usar subclass mock maker nos testes; eles não precisam de mock inline.

## Limitações

- In-memory, sem JPA, PostgreSQL, autenticação, permissões, paginação ou frontend conectado. Não é API pronta para uso real. O servidor fica restrito a 127.0.0.1 por padrão.
- Os códigos de enum são independentes dos rótulos em português do Angular; a etapa 08 terá mapeamento e migração explícitos, sem misturar os dados do localStorage automaticamente.
- Não é auditoria imutável nem garantia transacional distribuída; os dados são recalculados quando apontamentos alteram. Não há coleta de sensores, ciclo ideal por produto ou períodos planejados descontínuos.
