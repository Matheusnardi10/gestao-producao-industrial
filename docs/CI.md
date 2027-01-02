# Integração contínua — GitHub Actions

O workflow em `.github/workflows/ci.yml` executa automaticamente nos pushes para main, pull requests e execução manual pelo GitHub. Não publica imagens, não faz deploy e não utiliza o banco nem as senhas do desenvolvedor.

| Job | Verificações |
|---|---|
| Angular | Node 24, npm ci, testes TypeScript, compilação de produção |
| Java | JDK 21, Maven clean verify, PostgreSQL 18 temporário, migrações, persistência, regras industriais e segurança |
| Docker | Build dos dois Dockerfiles, healthchecks, Nginx + API + banco, autenticação, permissões e auditoria; recriação dos containers preservando o volume |

O workflow usa permissões de leitura do repositório e referências de ações fixadas em commits. O banco do job Java recebe um usuário JDBC sem privilégios de superusuário. O job Docker gera chaves aleatórias descartáveis no runner e destrói somente os recursos próprios do teste, inclusive o volume temporário.

## Conferir no GitHub

Abra a aba **Actions** do repositório depois de enviar os arquivos. Se os workflows estiverem desativados, habilite-os. Selecione **CI - Gestão Industrial** e confira os três jobs; em caso de falha, abra o passo vermelho para ver a saída. O primeiro build de imagens pode demorar. Também é possível executar manualmente usando Run workflow.

A configuração foi validada com actionlint; os testes unitários/integrados foram executados localmente sem Docker. O script de smoke test também foi validado diretamente contra Angular, API e PostgreSQL 18.6 locais, incluindo reinício da API e banco, sem containers. O resultado real do GitHub Actions depende da primeira execução no repositório. O workflow não requer secrets de produção e não modifica o banco local.

**Não copie o comando de limpeza do runner para seu terminal de desenvolvimento:** ele contém down -v, propositalmente usado apenas para a base descartável da CI.
