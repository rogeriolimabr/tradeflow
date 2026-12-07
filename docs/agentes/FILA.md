# Fila de trabalho dos agentes

Uma tarefa por execução, de cima para baixo. O construtor marca `[x]` e o nº do PR ao terminar.
Tarefas com **[DONO]** param e esperam aprovação do Rogerio (mexem em dados de produção ou publicação de dados).
Tarefas com **[BLOQUEADA]** ou **[EM CURSO]** não se começam.

Critério de "em uso" (decisão do dono, 2026-12-07): só se migra o que teve registos criados/alterados
nos últimos 90 dias ou faz parte do fluxo real de uma equipa. O resto não se copia (dados continuam guardados).

## Fila
Prioridade: pôr a produção na Vercel a funcionar (hoje dá 500 porque grava em disco local). Por isso T3 e T4 vêm primeiro.
- [ ] T3 **[EM CURSO — sessão principal, não pegar]** Interface assíncrona do armazenamento (`StoreAsync`) com adaptador `node:sqlite` — mesmo comportamento, testes iguais a passar.
- [ ] T4 **[EM CURSO — sessão principal, não pegar]** Adaptador Turso (`@tursodatabase/serverless`) com `TURSO_DB_URL`/`TURSO_DB_AUTH` (nomes já criados na Vercel, só em produção); filtros no SQL, sem cache de tabela inteira. Testes só com SQLite local.
- [x] T1 (PR #1) Migrar `src/modulos/acesso/servidor/` para TypeScript estrito (sessoes, contas, senha, primeiro-acesso, usuario-publico). Zod em toda entrada.
- [ ] T2 **[BLOQUEADA até T4 entrar]** Limitador de tentativas de login persistido na base (sai da memória; achado médio da auditoria).
- [x] T5 (PR #2) Arquivos em Vercel Blob (adaptador ao lado do disco local).
- [ ] T6 Fuso horário configurável da operação (corrige `formatarDataHora`, que usa o fuso do aparelho). Valores em Kz.
- [ ] T7 **[BLOQUEADA]** Migrar módulos Campo, CRM, KubuKa, QUERO — espera o levantamento de uso (só o que é usado).
- [ ] T8 **[DONO]** Primeira carga de dados no Turso de produção.
