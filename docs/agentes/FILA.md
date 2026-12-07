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

## Faixas (execuções em paralelo)
Três turnos trabalham ao mesmo tempo, cada um na sua faixa, para não pisarem o mesmo trabalho:
- **Faixa A** — inventário e tarefas sem número par/ímpar de réplica: T2…T9x e tudo o que não for réplica.
- **Faixa B** — réplicas com número PAR (T10, T12, T14…).
- **Faixa C** — réplicas com número ÍMPAR (T11, T13, T15…).
Branch de cada execução: `claude/<faixa>-<tarefa>` (ex.: `claude/b-T10`). A trava é por faixa.
Ao fazer merge: se a main andou, rebase e tenta de novo (até 3 vezes); conflito na FILA/PASSAGEM resolve-se mantendo as duas linhas.

## Fila
- [x] T3 (substituída: a réplica mantém o armazenamento síncrono; ver T4) Interface assíncrona do armazenamento (`StoreAsync`) com adaptador `node:sqlite` — mesmo comportamento, testes iguais a passar.
- [x] T4 (sessão principal) Adaptador Turso (`@tursodatabase/serverless`) com `TURSO_DB_URL`/`TURSO_DB_AUTH` (nomes já criados na Vercel, só em produção); filtros no SQL, sem cache de tabela inteira. Testes só com SQLite local.
- [x] T1 (PR #1) Migrar `src/modulos/acesso/servidor/` para TypeScript estrito (sessoes, contas, senha, primeiro-acesso, usuario-publico). Zod em toda entrada.
- [x] T2 (PR #3) Limitador de tentativas de login persistido na base (sai da memória; achado médio da auditoria).
- [x] T5 (PR #2) Arquivos em Vercel Blob (adaptador ao lado do disco local).
- [x] T6 (PR #4) Fuso horário configurável da operação (corrige `formatarDataHora`, que usa o fuso do aparelho). Valores em Kz.
- [ ] T9 **[BLOQUEADA]** (substituída) (dividida por app: T9a–T9e; uma por execução, porque só o TradeFlow tem 284 entidades e ~330 páginas)
- [x] T9a (PR #6, inventário parcial: 40 de 284 entidades medidas; resto na T9a2) App TradeFlow, appId 6a8e1571ff7707553d5d1667 Resultado em docs/paridade/tradeflow.md.
- [x] T9a2 (PR #7; funções e workflows ficam na T9a3) Completar docs/paridade/tradeflow.md (SÓ LEITURA no Base44, appId 6a8e1571ff7707553d5d1667): medir o uso das 244 entidades listadas no fim do ficheiro (query_entities, sort -updated_date, limit 1, fields ["updated_date"]), cruzar páginas e funções (base44/functions, 432) com as entidades usadas, e acrescentar tarefas de réplica para as páginas usadas que faltem.
- [x] T10 (PR #8) Réplica TradeFlow: Vendas diárias (a página grava em VendaCampo via registrarVendaCampoSeguro). Base44: src/pages/VendasDiario.jsx. Recurso `vendas` no módulo Campo; travas e testes em tests/vendas.test.ts. Fora desta tarefa (ficam por fazer): ServicoAtivo/contrato por empresa, escolha de loja atribuída, ação derivada, pontos XP, metas e painel SalesDailyPanel (interface).
- [x] T11 (PR #9; faltam fotos do produto/validade e o painel Vencimentos.jsx) Réplica TradeFlow: Vencimentos (entidade Vencimento, usada hoje). Base44: src/pages/Vencimentos.jsx e RegistroVencimentos.jsx. Recurso `vencimentos` no módulo Campo; testes em tests/vencimentos.test.ts.
- [ ] T12 Réplica TradeFlow: Reabastecimento (entidade Reabastecimento, usada hoje; não existe). Base44: procurar a página com grep 'Reabastecimento' em src/pages.
- [ ] T11 Réplica TradeFlow: Vencimentos (entidade Vencimento, usada hoje; não existe). Base44: src/pages/Vencimentos.jsx e RegistroVencimentos.jsx.
- [x] T12 (PR #9) Réplica TradeFlow: Reabastecimento (entidade Reabastecimento, usada hoje). Base44: não tem página própria; vive em src/components/campo/ReabastecimentoPanel.jsx (dentro do CheckDiario). Recurso `reabastecimentos` no módulo Campo; testes em tests/reabastecimentos.test.ts. Fora desta tarefa: pedido de aprovação da conquista ao supervisor (função criarPedidoConquistaEspaco, ApprovalRequest, 150/75 pontos), cadastro de produto faltante, rascunho local e fila offline, ecrã (interface).
- [ ] T13 Réplica TradeFlow: Check diário completo (entidade CheckDiario, usada hoje; parcial em campo/visitas). Base44: src/pages/CheckDiario.jsx (157 KB, dividir em partes).
- [ ] T14 Réplica TradeFlow: Roteiro diário e roteiro fixo (RoteiroDiario usado hoje, RoteiroFixo até 2026-11-05; parcial em campo/roteiros). Base44: src/pages/Roteiro.jsx e RoteiroFixo.jsx.
- [ ] T15 Réplica TradeFlow: Ponto digital e eletrónico (PontoDigital, PontoEletronico usados hoje; parcial em campo/ponto). Base44: src/pages/PontoDigital.jsx e Ponto.jsx.
- [ ] T16 Réplica TradeFlow: Pesquisa do repositor e preços da concorrência (PesquisaRepositorPadrao hoje, PrecoConcorrenteLoja 2026-12-06; parcial em campo/levantamentos). Base44: src/pages/PesquisaRepositor.jsx, GuerraPreco.jsx, VendasConcorrencia.jsx.
- [ ] T17 Réplica TradeFlow: Ações de campo (entidade Acao, 2026-12-06; não existe). Base44: src/pages/Acoes.jsx e AcaoDetalhe.jsx.
- [ ] T18 Réplica TradeFlow: Fotos do check (FotoCheck, hoje; parcial em campo/fotos). Base44: src/pages/CheckFotografico.jsx e Fotos.jsx.
- [ ] T19 Réplica TradeFlow: Metas mensais (entidade Meta, 2026-11-18; não existe). Base44: src/pages/MetaMensuais.jsx.
- [ ] T20 Réplica TradeFlow: Contratos (entidade Contrato, 2026-11-07; não existe). Base44: src/pages/Contratos.jsx.
- [ ] T21 Réplica TradeFlow: Missão diária (entidade MissaoDiaria, 2026-12-04; não existe). Base44: src/pages/MissaoDiaria.jsx e PainelMotivador.jsx. Listar travas (estados PENDENTE/EM_EXECUCAO, evidência obrigatória), teste por trava.
- [ ] T22 Réplica TradeFlow: Cobrança de pendências (CobrancaPendencia, hoje; não existe). Base44: src/pages/MinhasPendencias.jsx.
- [ ] T23 Réplica TradeFlow: Ficha de cadastro e crachá (FichaCadastro, 2026-12-03; não existe). Base44: src/pages/FichaCadastro.jsx e CrachaDigital.jsx.
- [ ] T24 Réplica TradeFlow: Ata diária de melhorias (AtaMelhoria, hoje; não existe). Base44: src/pages/AtaDiariaMelhorias.jsx.
- [ ] T25 Réplica TradeFlow: Formação (Treinamento 2026-12-04, RespostaQuiz hoje, Curso, CertificadoCurso; não existem). Base44: src/pages/Treinamentos.jsx, Academia.jsx, BibliotecaTreinamento.jsx, GestaoCertificados.jsx.
- [ ] T26 Réplica TradeFlow: Inteligência de mercado (ProdutoConcorrente hoje, InteligenciaConcorrente 2026-12-06; não existem). Base44: src/pages/MarketIntelligence.jsx.
- [ ] T27 Réplica TradeFlow: Suporte e dificuldades (SupportTicket, DificuldadeUsuario, 2026-12-06; não existem). Base44: src/pages/AdminSuporte.jsx, CentralComunicacao.jsx, PainelDificuldades.jsx.
- [ ] T28 Réplica TradeFlow: Falhas de stock e avisos de atenção (FalhaGuardarStock 2026-12-05, AvisoAtencao hoje; não existem). Base44: src/pages/PainelFalhasStock.jsx e GestaoAlertas.jsx.
- [ ] T29 Réplica TradeFlow: Sortido da rede (SortidoRede, 2026-10-23; não existe). Base44: src/pages/SortidoRede.jsx.
- [ ] T30 Réplica TradeFlow: Incidentes operacionais (IncidenteOperacional, 2026-11-06; não existe). Base44: src/pages/RegistroIncidentes.jsx e CentroSeguranca.jsx.
- [ ] T31 Réplica TradeFlow: Plano de incentivo (PlanoIncentivo 2026-11-05, PremioIncentivo; não existem). Base44: src/pages/PlanoIncentivoPage.jsx.
- [ ] T32 Réplica TradeFlow: Rede social interna (PostRedeSocial, StoryRedeSocial, hoje; não existem; baixa prioridade). Base44: src/pages/RedeSocial.jsx.
- [ ] T33 Réplica TradeFlow: Carteira e botão de pânico (Wallet, hoje; não existe; confirmar com o dono antes: envolve valores). Base44: src/pages/Wallet.jsx e BotaoPanico.jsx.
- [ ] T9a3 Cruzar funções (base44/functions, 432) e workflows (75) do app TradeFlow com as entidades usadas (SÓ LEITURA, appId 6a8e1571ff7707553d5d1667); acrescentar a docs/paridade/tradeflow.md e criar tarefas para funções de negócio usadas que faltem.
- [ ] T9b App Campo, appId 6ac6103d8b0c69224d2a9f1e. Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T9c App CRM, appId 6ac63d8200425193a00e0f9b. Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T9d App KUBUKA, appId 6aabe63f9c305dc71f9b7d5e. Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T9e App Demanda, appId 6aa5bd899d01fb1a2cac82d2 (confirmar se é o QUERO). Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T7 **[BLOQUEADA]** (substituída pelas tarefas que a T9 criar)
- [ ] T8 **[DONO]** Primeira carga de dados no Turso de produção.
