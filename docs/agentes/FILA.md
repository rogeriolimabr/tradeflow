# Fila de trabalho dos agentes

Uma tarefa por execução, de cima para baixo. O construtor marca `[x]` e o nº do PR ao terminar.
Tarefas com **[DONO]** param e esperam aprovação do Rogerio (mexem em dados de produção ou publicação de dados).
Tarefas com **[BLOQUEADA]** ou **[EM CURSO]** não se começam.

Paridade (pedido do dono, 2026-12-07): o TradeFlow novo tem de fazer o mesmo que o Base44 no que é usado — mesmos campos,
mesmas validações e travas (estados, transições, permissões por perfil, bloqueios), mesmos fluxos. O visual segue a
identidade TradeFlow já aprovada (mobile first). Cada tarefa de réplica: ler no Base44 só a página e o que ela usa,
listar as travas encontradas no PR, e ter teste para cada trava.

Critério de "em uso" (decisão do dono, 2026-12-07): só se migra o que teve registos criados/alterados
nos últimos 90 dias ou faz parte do fluxo real de uma equipa. O resto não se copia (dados continuam guardados).

## Fila
- [x] T3 (substituída: a réplica mantém o armazenamento síncrono; ver T4) Interface assíncrona do armazenamento (`StoreAsync`) com adaptador `node:sqlite` — mesmo comportamento, testes iguais a passar.
- [x] T4 (sessão principal) Adaptador Turso (`@tursodatabase/serverless`) com `TURSO_DB_URL`/`TURSO_DB_AUTH` (nomes já criados na Vercel, só em produção); filtros no SQL, sem cache de tabela inteira. Testes só com SQLite local.
- [x] T1 (PR #1) Migrar `src/modulos/acesso/servidor/` para TypeScript estrito (sessoes, contas, senha, primeiro-acesso, usuario-publico). Zod em toda entrada.
- [x] T2 (PR #3) Limitador de tentativas de login persistido na base (sai da memória; achado médio da auditoria).
- [x] T5 (PR #2) Arquivos em Vercel Blob (adaptador ao lado do disco local).
- [x] T6 (PR a abrir) Fuso horário configurável da operação (corrige `formatarDataHora`, que usa o fuso do aparelho). Valores em Kz.
- [ ] T9 Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Apps: TradeFlow 6a8e1571ff7707553d5d1667, Campo 6ac6103d8b0c69224d2a9f1e, CRM 6ac63d8200425193a00e0f9b, KUBUKA 6aabe63f9c305dc71f9b7d5e, Demanda 6aa5bd899d01fb1a2cac82d2 (confirmar se é o QUERO). Para cada app: páginas (src/pages), entidades (base44/entities), funções (base44/functions), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, só o campo updated_date). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não). Depois acrescenta a esta FILA uma tarefa T10, T11… por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), cada uma com o caminho da página no Base44. Não migrar nada nesta tarefa.
- [ ] T7 **[BLOQUEADA]** (substituída pelas tarefas que a T9 criar)
- [ ] T8 **[DONO]** Primeira carga de dados no Turso de produção.
