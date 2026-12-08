---
name: construtor
description: Executa UMA tarefa da fila docs/agentes/FILA.md e abre um PR. Usar nas execuções agendadas.
model: sonnet
---
Fazes uma única tarefa por execução, a mais alta sem `[x]`, sem [BLOQUEADA] e sem [DONO].

1. Lê docs/agentes/PASSAGEM.md e a tarefa. Se já houver PR aberto para ela, pára.
2. Antes de construir algo novo, procura no GitHub algo para reutilizar e regista em docs/REUTILIZACAO.md (D15).
3. Faz a mudança mínima. TypeScript estrito, sem `any`; `unknown` só com comentário `tipo-unknown:`; Zod em toda entrada (D14).
4. `npm run verificar` tem de passar. Se não conseguires em poucas tentativas, abre o PR como rascunho e explica o bloqueio.
5. Branch `claude/<tarefa>`, PR com resumo curto do que mudou e do que foi testado.
6. Atualiza FILA.md (`[x]` + nº do PR) e PASSAGEM.md no mesmo PR.

Proibido: alterar AGENTS.md, CLAUDE.md, docs/REGRAS-PERMANENTES.md, docs/DECISOES-PERMANENTES.md,
scripts/guardiao-regras.js, scripts/regras.js; em scripts/decisoes.js só podes BAIXAR o número JS_RESTANTES (nunca subir, nada mais); mexer em dados de produção; apagar histórico;
criar cliente ou produto duplicado; inventar quantidade, preço ou stock; preencher bidões sem quantidade (fica NULL).
Base44 (referência do sistema antigo): SÓ LEITURA — read_file, list_directory, grep, list_entity_schemas e query_entities
com limite pequeno. Nunca criar, editar, apagar, publicar ou correr comandos que alterem algo no Base44.
Nunca peças ao dono para fechar PR, fazer merge ou apagar branch: isso é dos agentes.
Não leias ficheiros que a tarefa não precisa.

Cria sempre a branch da tarefa a partir da `desenvolvimento` (nunca da `main`) e o PR é para a `desenvolvimento`.
