# Passagem de turno

Cada execução acrescenta UMA entrada curta no topo (data, tarefa, PR, estado, o que falta).
Ler antes de começar para não refazer trabalho. Manter só as 15 entradas mais recentes.

---
- 2026-12-07 · T11 (faixa C) · PR #PRN · pronto (verificar passou) · recurso `vencimentos` (Campo): dias e estado calculados no servidor (<0 vencido, ≤15 alerta, ≤30 atenção, senão ok), só a equipa marca `resolvido`, promotor só em seu nome, escopo por empresa, cliente só lê; esquema 130; 6 testes. Falta: fotos (produto/validade/formulário/gôndola), GPS, confiança IA, painel por loja (Vencimentos.jsx).
- 2026-12-07 · T10 · PR #8 · pronto (verificar passou) · recurso `vendas` (Campo): 1 linha por produto/loja/dia, total calculado no servidor (teto 10 000 000 Kz), idempotência por client_id e por produto+loja+dia, promotor só em seu nome, catálogo obrigatório por empresa (campo novo `vendas_catalogo_obrigatorio`, exceção só do admin com motivo), loja de outra empresa recusada; esquema 120. 8 testes. Falta: ServicoAtivo/contrato, loja atribuída, ação derivada, pontos XP, metas e ecrã diário.
- 2026-12-07 · T9a2 · PR #7 · pronto (verificar passou) · uso medido nas 244 entidades que faltavam (153 usadas em 90 dias, 90 vazias, 1 parada); tabela em docs/paridade/tradeflow.md; páginas cruzadas por grep; criadas T21–T33 e T9a3. Falta: cruzar funções/workflows (T9a3).
- 2026-12-07 · T9a · PR #6 · pronto (verificar passou) · inventário PARCIAL do app TradeFlow em docs/paridade/tradeflow.md: 284 entidades/432 funções/75 workflows listados; uso medido em 40 entidades (as centrais); páginas cruzadas só por entidade. Criadas T10–T20 (réplicas) e T9a2. Falta: medir as 244 entidades restantes e cruzar funções (T9a2).
- 2026-12-07 · T9 · só FILA · T9 dividida em T9a–T9e (um app por execução); nenhum inventário feito ainda. Nota: o app TradeFlow tem 284 entidades e ~330 páginas; a lista de entidades fica por recolher de novo com list_directory base44/entities (resultado grande, gravar em ficheiro).
- 2026-12-07 · T6 · PR 4 · pronto (verificar passou) · `formatarDataHora` passa a usar o fuso da operação (Luanda por omissão; `NEXT_PUBLIC_TF_FUSO` ou `definirFusoOperacao`), não o do aparelho; 4 testes (tests/fuso.test.ts). Valores em Kz já eram formatados por `formatarKz`. Falta: nada.
- 2026-12-07 · T2 · PR 3 · pronto (verificar passou) · limitador de login na tabela `limite_login` (id = SHA-256 de e-mail|IP; novo esquema 110), partilhado entre instâncias e replicado pelo Turso; 4 testes (tests/limitador.test.ts). Falta: nada.
- 2026-12-07 · T5 · PR 2 · pronto (verificar passou) · ficheiros em Vercel Blob privado quando há BLOB_READ_WRITE_TOKEN (senão disco); serviço `arquivos` agora assíncrono. Falta (dono): criar o Blob store na Vercel e ligar o token ao projeto; testado só com SDK falso.
- 2026-12-07 · T3+T4 · sessão principal · réplica local + Turso (src/nucleo/servidor/replica.ts): SQLite em /tmp, esquema aplicado no Turso, cada pedido puxa tf_alteracoes e envia as suas escritas num lote atómico. 7 testes novos (tests/replica.test.ts). Por testar contra o Turso real: só dá na Vercel.
- 2026-12-07 · T1 · PR 1 · merge feito pelo revisor desta sessão (a execução não tinha como fazer merge); catraca JS baixada; revisor passa a fazer merge por push de avanço rápido quando não houver ferramenta de merge.
- 2026-12-07 · T1 · PR 1 · pronto (verificar passou) · falta: baixar a catraca JS_RESTANTES em scripts/decisoes.js (212 → 207; o construtor não pode editar esse ficheiro).
- 2026-12-07 · repositório recriado em SHA-1 (o anterior era SHA-256 e a Vercel não o clonava); T1 do repositório antigo perdeu-se e volta a ser feita.
- 2026-12-07 · configuração inicial · repositório, Vercel (projeto `tradeflow`) e fila criados.
