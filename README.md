# Sistema de Gestão de Produção Industrial

Versão 0.3.0 — etapa 3. Frontend demonstrativo para acompanhamento de operações industriais. O projeto não possui nome comercial, servidor de API, banco de dados ou autenticação nesta etapa.

## Funcionalidades

- **Visão geral:** produção, qualidade, refugo e máquinas operando; gráfico diário com filtro de hoje, 7 ou 30 dias; situação das máquinas, progresso das ordens e manutenções pendentes.
- **Máquinas:** cadastro, edição, exclusão, busca, filtro por status, setor e capacidade de peças por hora.
- **Ordens de produção:** produto, máquina, quantidade planejada, prazo, prioridade e status; progresso calculado a partir de peças aprovadas.
- **Apontamentos:** ordem, data, turno, operador, peças aprovadas, rejeitadas e motivo do refugo.
- **Manutenção:** intervenções preventivas/corretivas, data, responsável, descrição e status.
- **Persistência local:** alterações no localStorage; botão para restaurar dados de exemplo. A exclusão de máquinas e ordens vinculadas é bloqueada para preservar as referências.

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

Ao abrir a etapa 3 pela primeira vez **no mesmo navegador, perfil e endereço/porta**, o sistema lê a chave anterior `industrial-demo-v1`, cria os cadastros a partir dos nomes já existentes e grava os novos dados em `industrial-demo-v3`. Os IDs, quantidades, datas, ordens, máquinas, apontamentos e registros de manutenção são mantidos. Os códigos e matrículas importados são IDs provisórios, editáveis, e o setor principal de operadores importados fica sem definição para evitar suposições. A versão anterior não é alterada; alterações posteriores na etapa 3 não são sincronizadas de volta. Nomes de cadastros passam a refletir a informação atual, não um histórico de renomeações. Não há sincronização entre computadores.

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

As datas e alertas usam o dia local do dispositivo. Uma ordem concluída não fica atrasada; uma manutenção concluída não gera pendência. A data de conclusão real e o histórico de alterações de status ainda não são registrados.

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
- Progresso de uma ordem = aprovadas vinculadas / quantidade planejada × 100. A barra visual é limitada a 100%, mas o percentual pode ultrapassar 100%.
- O filtro de período se aplica aos apontamentos, não aos estados atuais das máquinas/ordens/manutenções.
- Os dados fictícios são gerados com base na data local ao iniciar sem dados ou restaurar o exemplo.
- OEE não é exibido como indicador real: o cálculo necessita também de disponibilidade e desempenho com tempos produtivos confiáveis.

## Limites da etapa

- Dados são fictícios e ficam restritos ao navegador/dispositivo; não há sincronização entre usuários.
- Status de máquinas, ordens e manutenção são alterados manualmente.
- A interface não é um sistema de produção industrial pronto para uso empresarial.
- Próximas etapas: regras de produção, implementar API Spring Boot/PostgreSQL, controle de paradas, autenticação e permissões, relatórios, OEE e testes de integração.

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

O .gitignore exclui dependências instaladas, cache e build. Mantenha package-lock.json no repositório para reproduzir a instalação.

## Validação da versão 0.3.0

- Compilação de produção validada com Node.js 24.
- Testes de regras de negócio: 20 aprovados.
- Verificação em Chromium: navegação, cadastros de setor, produto e operador; exclusão de produto sem vínculos, edição de máquina e manutenção contextual; criação de máquina, ordem e apontamento por vínculos; motivo de refugo obrigatório; bloqueio de duplicidade e exclusão vinculada; inativação preservando vínculos e impedindo novos; renomeação refletida no detalhe; filtros, CSV, persistência após recarregar, migração de instalação anterior; viewport de 390 px. Sem erros JavaScript observados nos fluxos testados.
- O teste de navegador foi executado no ambiente de desenvolvimento do projeto. A suíte entregue em `tests/` é a de regras de negócio; não requer navegador.
- O npm pode emitir avisos de depreciação de dependências transitivas e do pacote de ícones. A compilação não apresentou erros. Uma atualização e auditoria de dependências deve preceder a publicação em produção.

