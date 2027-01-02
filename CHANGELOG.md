# Histórico de versões

## 1.0.0 — revisão do escopo local

- Versão unificada no frontend, backend, API de saúde e documentação.
- Angular 20.3.36, Angular CLI/build 20.3.43 e Spring Boot 3.5.16; lockfile atualizado e instalação limpa validada.
- Testes de regressão e integração real com PostgreSQL.
- Migrações V1–V4 preservadas. A atualização não exige recriar o banco nem os usuários.
- Versão de portfólio em desenvolvimento; Docker e CI remoto ainda precisam de uma primeira execução comprovada. Alertas de ferramentas de desenvolvimento, revisão Java/imagens e deploy público seguro permanecem pendências.

## 0.10.1 — integração contínua

- Workflow GitHub Actions com testes e build Angular, testes Java com PostgreSQL e smoke test Docker.
- Teste de persistência, autorização, API, auditoria e migrações após recriação de containers.

## 0.10.0 — ambiente Docker

- Dockerfiles multiestágio, Nginx, Compose e PostgreSQL com volume persistente.
- Configuração de segredos locais e guia de execução/backup.

## 0.9.4 — auditoria

- Histórico de operações e autenticação, paginação, filtros e limitação de tentativas de login.

## 0.9.3 — administração

- Gerenciamento de usuários, perfis e redefinição de senhas.

## 0.9.x — segurança

- Autenticação JWT, proteção por perfil e provisionamento inicial.

## 0.8.x — persistência

- Integração Angular, Java e PostgreSQL, Flyway e persistência real.

## 0.7.x e anteriores — operação industrial

- Dashboard, cadastros, máquinas, ordens, apontamentos, paradas, qualidade, OEE e manutenção.
