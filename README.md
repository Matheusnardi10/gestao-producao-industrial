# Sistema de Gestão de Produção Industrial

> **Status: em desenvolvimento ativo** — versão 0.5.0 (etapa 05).
> Projeto de portfólio em evolução. Ainda não indicado para uso em operação industrial real.

Frontend demonstrativo para acompanhamento de operações industriais. O projeto não possui nome comercial, servidor de API, banco de dados ou autenticação nesta etapa.

## Roadmap

- [x] Etapa 01 — Estrutura inicial e identidade visual
- [x] Etapa 02 — Dashboard, detalhes e experiência do usuário
- [x] Etapa 03 — Cadastros de produtos, setores e operadores
- [x] Etapa 04 — Regras de negócio e controle de produção
- [x] Etapa 05 — Controle de paradas e qualidade
- [ ] Etapa 06 — Indicadores industriais e OEE
- [ ] Etapa 07 — Backend Java / Spring Boot
- [ ] Etapa 08 — PostgreSQL e integração frontend/backend
- [ ] Etapa 09 — Autenticação, permissões e segurança
- [ ] Etapa 10 — Testes finais, Docker, CI/CD e documentação

## Funcionalidades

- **Visão geral:** produção, qualidade, refugo e máquinas disponíveis; gráfico diário com filtro de hoje, 7 ou 30 dias; situação das máquinas, progresso das ordens e manutenções pendentes.
- **Máquinas:** cadastro, edição, exclusão, busca, filtro por status, setor e capacidade de peças por hora.
- **Ordens de produção:** produto, máquina, quantidade planejada, prazo, prioridade e status; progresso calculado a partir de peças aprovadas.
- **Apontamentos:** ordem, data, turno, operador, peças aprovadas, rejeitadas, classificação e motivo do refugo.
- **Manutenção:** intervenções preventivas/corretivas, data, responsável, descrição e status.
- **Persistência local:** alterações no localStorage; botão para restaurar dados de exemplo. A exclusão de máquinas e ordens vinculadas é bloqueada para preservar as referências.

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

Não é necessário instalar Angular CLI globalmente, Java, PostgreSQL ou configurar arquivo .env.

## Executar no Windows

1. Extraia o ZIP.
2. Abra a pasta `gestao-producao-industrial` no VS Code (a pasta que contém o package.json).
3. Abra um terminal PowerShell no VS Code e execute:

```powershell
npm ci
npm start
```

4. Acesse <http://localhost:4200> no navegador.
5. Para encerrar, pressione Ctrl+C no terminal.

Se a política do PowerShell impedir a execução de npm.ps1, use `npm.cmd ci` e `npm.cmd start`, sem alterar a política do computador.

### Testar em outro dispositivo da mesma rede (opcional)

```powershell
npm start -- --host 0.0.0.0
```

Use o endereço IPv4 do computador e a porta 4200. Permita o acesso no firewall apenas em redes confiáveis; o servidor é exclusivamente de desenvolvimento.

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
    data.service.ts          Estado e armazenamento local
    models.ts                Tipos, migração, referências e cálculos
    icons.ts                 Ícones Lucide
  main.ts                    Inicialização, rotas e locale pt-BR
  styles.css                 Layout responsivo
  index.html
tests/
  models.test.ts             Testes da regra de negócio
```

Angular 20, TypeScript, roteamento Angular Router, signals e formulários Angular; gráficos desenhados com CSS. Não são utilizadas APIs externas.

## Regras dos indicadores

- Produção = aprovadas + rejeitadas.
- Qualidade = aprovadas / produção × 100, quando há produção.
- Progresso de uma ordem = aprovadas vinculadas / quantidade planejada × 100. A barra visual é limitada a 100%; o percentual pode ultrapassar 100% se houver registros antigos acima da meta. Novos apontamentos não podem aumentar o excedente.
- O filtro de período se aplica aos apontamentos, não aos estados atuais das máquinas/ordens/manutenções.
- Os dados fictícios são gerados com base na data local ao iniciar sem dados ou restaurar o exemplo.
- OEE não é exibido como indicador real: o cálculo necessita também de disponibilidade e desempenho com tempos produtivos confiáveis.

## Limites da etapa

- Dados são fictícios e ficam restritos ao navegador/dispositivo; não há sincronização entre usuários nem controle de concorrência em várias abas.
- Status físico das máquinas e manutenção são atualizados manualmente, com validações; ordens usam o fluxo de status implementado na etapa 4.
- A interface não é um sistema de produção industrial pronto para uso empresarial.
- Próximas etapas: indicadores industriais e OEE (tempo planejado e desempenho), implementar API Spring Boot/PostgreSQL, autenticação e permissões, relatórios e testes de integração.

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
git commit -m "feat: controle de paradas e qualidade"
git push
```

O .gitignore exclui dependências instaladas, cache e build. Mantenha package-lock.json no repositório para reproduzir a instalação.

## Validação da versão 0.5.0

- Compilação de produção validada com Node.js 24.
- Testes de regras de negócio: 39 aprovados.
- Verificação em Chromium: abertura e encerramento de parada, bloqueio e retomada manual de ordem, classificação obrigatória de refugo, atualização e filtros de qualidade, persistência, migração e layout em 390 px.
- Os testes automatizados de regras de negócio da etapa 04 continuam passando.
- O teste de navegador foi executado no ambiente de desenvolvimento do projeto. A suíte entregue em `tests/` é a de regras de negócio; não requer navegador.
- O npm pode emitir avisos de depreciação de dependências transitivas e do pacote de ícones. A compilação não apresentou erros. Uma atualização e auditoria de dependências deve preceder a publicação em produção.

