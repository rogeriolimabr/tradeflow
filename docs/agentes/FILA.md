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

## Faixas e ondas (execuções em paralelo)
Três turnos trabalham ao mesmo tempo. Cada tarefa tem a sua faixa entre parênteses retos; cada turno só pega as da sua.
Assim nunca mexem no mesmo módulo ao mesmo tempo:
- **[A] Inventário e coordenação** — só lê o Base44 e escreve em docs/ (paridade, FILA). Não mexe em código de módulos.
  Também é a coordenadora: no início de cada execução trata primeiro os PRs marcados **[CONFLITO]**.
- **[B] Gestão, pessoas e comercial** — módulos fora do campo (organização, metas, contratos, formação, suporte, CRM, KubuKa, QUERO).
- **[C] Execução de campo** — tudo o que vive em src/modulos/campo (check, fotos, roteiros, ponto, levantamentos, ações).
Ordem: de cima para baixo, onda a onda. Tarefas novas criadas pelo inventário entram na onda certa já com a faixa ([B] ou [C]).
Branch de cada execução: `claude/<faixa>-<tarefa>` (ex.: `claude/c-T13`). A trava é por faixa.

Merge: sempre sem squash (avanço rápido da branch para a main), para o PR fechar sozinho. Ninguém pede ao dono para
fechar PR, fazer merge ou apagar branch.

Conflitos: ao fazer merge, se a main andou, rebase e tenta de novo (até 3 vezes). Conflito só em FILA.md, PASSAGEM.md ou
em listas de registo (módulos, navegação, permissões) resolve-se mantendo as duas entradas. Qualquer outro conflito: NÃO
forçar; pôr **[CONFLITO]** no título do PR e uma linha na PASSAGEM, e seguir para a próxima tarefa da faixa. A faixa A ou a
sessão principal resolvem.

Falhas: nenhuma faixa fica parada. Verificar a falhar ou revisor a recusar → corrigir até 2 vezes na mesma execução; se não
der, marcar **[BLOQUEADA: motivo]** e seguir para a próxima. A faixa A, a cada execução, reativa as faixas B e C que estejam
paradas com trabalho na fila e tenta resolver as tarefas [BLOQUEADA: …].

Limpeza (faixa A, uma vez por dia): apaga branches claude/* já entregues; arquiva entradas antigas da PASSAGEM (fica com
as 15 mais recentes) e da secção Feito em docs/agentes/arquivo/; tira do Git ficheiros que o .gitignore já exclui ou que
entraram por engano (atalhos, caches, logs). Nunca apaga código, testes, docs de paridade, dados nem histórico do Git.

## Feito
- [x] T3 (substituída: a réplica mantém o armazenamento síncrono; ver T4) Interface assíncrona do armazenamento (`StoreAsync`) com adaptador `node:sqlite` — mesmo comportamento, testes iguais a passar.
- [x] T4 (sessão principal) Adaptador Turso (`@tursodatabase/serverless`) com `TURSO_DB_URL`/`TURSO_DB_AUTH` (nomes já criados na Vercel, só em produção); filtros no SQL, sem cache de tabela inteira. Testes só com SQLite local.
- [x] T1 (PR #1) Migrar `src/modulos/acesso/servidor/` para TypeScript estrito (sessoes, contas, senha, primeiro-acesso, usuario-publico). Zod em toda entrada.
- [x] T2 (PR #3) Limitador de tentativas de login persistido na base (sai da memória; achado médio da auditoria).
- [x] T5 (PR #2) Arquivos em Vercel Blob (adaptador ao lado do disco local).
- [x] T6 (PR #4) Fuso horário configurável da operação (corrige `formatarDataHora`, que usa o fuso do aparelho). Valores em Kz.
- [x] T9a (PR #6, inventário parcial: 40 de 284 entidades medidas; resto na T9a2) App TradeFlow, appId 6a8e1571ff7707553d5d1667 Resultado em docs/paridade/tradeflow.md.
- [x] T9a2 (PR #7; funções e workflows ficam na T9a3) Completar docs/paridade/tradeflow.md (SÓ LEITURA no Base44, appId 6a8e1571ff7707553d5d1667): medir o uso das 244 entidades listadas no fim do ficheiro (query_entities, sort -updated_date, limit 1, fields ["updated_date"]), cruzar páginas e funções (base44/functions, 432) com as entidades usadas, e acrescentar tarefas de réplica para as páginas usadas que faltem.
- [x] T10 (PR #8) Réplica TradeFlow: Vendas diárias (a página grava em VendaCampo via registrarVendaCampoSeguro). Base44: src/pages/VendasDiario.jsx. Recurso `vendas` no módulo Campo; travas e testes em tests/vendas.test.ts. Fora desta tarefa (ficam por fazer): ServicoAtivo/contrato por empresa, escolha de loja atribuída, ação derivada, pontos XP, metas e painel SalesDailyPanel (interface).
- [x] T11 (PR #9; faltam fotos do produto/validade e o painel Vencimentos.jsx) Réplica TradeFlow: Vencimentos (entidade Vencimento, usada hoje). Base44: src/pages/Vencimentos.jsx e RegistroVencimentos.jsx. Recurso `vencimentos` no módulo Campo; testes em tests/vencimentos.test.ts.
- [x] T12 (PR #10) Réplica TradeFlow: Reabastecimento (entidade Reabastecimento, usada hoje). Base44: não tem página própria; vive em src/components/campo/ReabastecimentoPanel.jsx (dentro do CheckDiario). Recurso `reabastecimentos` no módulo Campo; testes em tests/reabastecimentos.test.ts. Fora desta tarefa: pedido de aprovação da conquista ao supervisor (função criarPedidoConquistaEspaco, ApprovalRequest, 150/75 pontos), cadastro de produto faltante, rascunho local e fila offline, ecrã (interface).

## Fila
### Onda 1 — o dia a dia do campo e da gestão (entidades usadas hoje)
- [ ] T13 **[C]** Réplica TradeFlow: Check diário completo (entidade CheckDiario, usada hoje; parcial em campo/visitas). Base44: src/pages/CheckDiario.jsx (157 KB, dividir em partes). **PARCIAL (T13a feita, PR #11 já na main; T13b-itens feita, PR em aberto: recurso `check_itens` com estado calculado, stock ≥ frente, preço Kz inteiro, score/semáforo e interpretarPrecoKz como regras puras):** recurso `checks_diarios` (ficha por visita) com testes em tests/checks-diarios.test.ts. **T13c feita (PR em aberto): score_visita (regra real do Base44: GPS 15, fachada 15, stock 20, rupturas até 20, depois 10, ponto extra 10, saída 10; loja fechada 50), rupturas e duracao_minutos calculados na ficha e recalculados a cada item gravado.** **Falta (T13d):** selo Loja Perfeita completo na ficha (score + rupturas), preços/frentes/armazém, resolução (prazo, status_prazo, responsável, evidência, validação do gestor; vive em `ocorrencias`), ação derivada loja+data, escolha_manual e fila de atribuições, foto de saída pendente, evidência offline perdida, hash_bloco/client_write_id, IA da foto do depois, telemetria app_versao, ecrã. Páginas grandes do CheckDiario.jsx por ler.
- [ ] T18 **[C]** Réplica TradeFlow: Fotos do check (FotoCheck, hoje; parcial em campo/fotos). Base44: src/pages/CheckFotografico.jsx e Fotos.jsx.
- [ ] T14 **[C]** Réplica TradeFlow: Roteiro diário e roteiro fixo (RoteiroDiario usado hoje, RoteiroFixo até 2026-11-05; parcial em campo/roteiros). Base44: src/pages/Roteiro.jsx e RoteiroFixo.jsx.
- [ ] T15 **[C]** Réplica TradeFlow: Ponto digital e eletrónico (PontoDigital, PontoEletronico usados hoje; parcial em campo/ponto). Base44: src/pages/PontoDigital.jsx e Ponto.jsx.
- [ ] T16 **[C]** Réplica TradeFlow: Pesquisa do repositor e preços da concorrência (PesquisaRepositorPadrao hoje, PrecoConcorrenteLoja 2026-12-06; parcial em campo/levantamentos). Base44: src/pages/PesquisaRepositor.jsx, GuerraPreco.jsx, VendasConcorrencia.jsx.
- [x] T22 **[B]** (PR #12; recurso `cobrancas_pendencias` no módulo Organização, esquema 160, tests/cobrancas-pendencias.test.ts; falta: geração automática das pendências do dia (função/fluxo no Base44, T9a3), várias respostas por cobrança, lista de pendências por item (tipo/loja), mensagem direta e ecrã) Réplica TradeFlow: Cobrança de pendências (CobrancaPendencia). Base44: src/pages/MinhasPendencias.jsx.
- [x] T19 **[B]** (PR #16; recurso `metas_mensais` no módulo Organização, esquema 170, tests/metas-mensais.test.ts; a página usa MetaFinanceira, não Meta; falta: receita realizada por cliente (depende de Pagamento/contratos, T20), geração da sugestão a partir de checks/missões/pagamentos reais e ecrã) Réplica TradeFlow: Metas mensais (MetaFinanceira). Base44: src/pages/MetaMensuais.jsx, função sugerirMetasDinamicas.
- [ ] T20 **[B]** Réplica TradeFlow: Contratos (entidade Contrato, 2026-11-07; não existe). Base44: src/pages/Contratos.jsx.
- [ ] T24 **[B]** Réplica TradeFlow: Ata diária de melhorias (AtaMelhoria, hoje; não existe). Base44: src/pages/AtaDiariaMelhorias.jsx.
- [x] T9a3 **[A]** (PR a abrir; funções cruzadas em docs/paridade/tradeflow.md, criadas T34–T40) Cruzar funções (base44/functions, 432) e workflows (75) do app TradeFlow com as entidades usadas (SÓ LEITURA, appId 6a8e1571ff7707553d5d1667); acrescentar a docs/paridade/tradeflow.md e criar tarefas para funções de negócio usadas que faltem.
- [x] T9b **[A]** (PR a abrir; inventário em docs/paridade/campo.md, criadas T41–T50) App Campo, appId 6ac6103d8b0c69224d2a9f1e. Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T9c **[A]** App CRM, appId 6ac63d8200425193a00e0f9b. Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T9d **[A]** App KUBUKA, appId 6aabe63f9c305dc71f9b7d5e. Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).
- [ ] T9e **[A]** App Demanda, appId 6aa5bd899d01fb1a2cac82d2 (confirmar se é o QUERO). Inventário de paridade com o Base44 (SÓ LEITURA no Base44). Para o app: páginas (src/pages), entidades (base44/entities), funções/workflows (base44/shared, base44/workflows), automações. Uso: por entidade, data do último registo alterado (query_entities, sort -updated_date, limit 1, fields ["updated_date"]; várias chamadas em paralelo). Grava docs/paridade/<app>.md com tabela: item · usado nos últimos 90 dias? · existe no TradeFlow novo (sim/parcial/não; ver src/modulos/*/recursos). Depois acrescenta à FILA uma tarefa por página/fluxo USADO e ainda não igual, ordenadas por uso (mais usado primeiro), com o caminho da página no Base44. Não migrar nada. Usar só o appId indicado (nunca inventar IDs).

### Onda 2 — pessoas, formação e alertas
- [ ] T17 **[C]** Réplica TradeFlow: Ações de campo (entidade Acao, 2026-12-06; não existe). Base44: src/pages/Acoes.jsx e AcaoDetalhe.jsx.
- [ ] T21 **[C]** Réplica TradeFlow: Missão diária (entidade MissaoDiaria, 2026-12-04; não existe). Base44: src/pages/MissaoDiaria.jsx e PainelMotivador.jsx. Listar travas (estados PENDENTE/EM_EXECUCAO, evidência obrigatória), teste por trava.
- [ ] T28 **[C]** Réplica TradeFlow: Falhas de stock e avisos de atenção (FalhaGuardarStock 2026-12-05, AvisoAtencao hoje; não existem). Base44: src/pages/PainelFalhasStock.jsx e GestaoAlertas.jsx.
- [ ] T30 **[C]** Réplica TradeFlow: Incidentes operacionais (IncidenteOperacional, 2026-11-06; não existe). Base44: src/pages/RegistroIncidentes.jsx e CentroSeguranca.jsx.
- [ ] T23 **[B]** Réplica TradeFlow: Ficha de cadastro e crachá (FichaCadastro, 2026-12-03; não existe). Base44: src/pages/FichaCadastro.jsx e CrachaDigital.jsx.
- [ ] T25 **[B]** Réplica TradeFlow: Formação (Treinamento 2026-12-04, RespostaQuiz hoje, Curso, CertificadoCurso; não existem). Base44: src/pages/Treinamentos.jsx, Academia.jsx, BibliotecaTreinamento.jsx, GestaoCertificados.jsx.
- [ ] T27 **[B]** Réplica TradeFlow: Suporte e dificuldades (SupportTicket, DificuldadeUsuario, 2026-12-06; não existem). Base44: src/pages/AdminSuporte.jsx, CentralComunicacao.jsx, PainelDificuldades.jsx.
- [ ] T31 **[B]** Réplica TradeFlow: Plano de incentivo (PlanoIncentivo 2026-11-05, PremioIncentivo; não existem). Base44: src/pages/PlanoIncentivoPage.jsx.

### Onda 3 — outros apps (as tarefas que a T9b–T9e criarem): app Campo → faixa C; CRM, KUBUKA e Demanda/QUERO → faixa B

### Onda 2b — criadas pela T9a3
- [ ] T34 **[B]** Réplica TradeFlow: Recrutamento e candidaturas (Base44: src/pages/Recrutamento.jsx, RecrutamentoProcesso.jsx, Candidatura.jsx; funções carregarRecrutamentoAdmin, avaliarCandidato, submeterCandidatura). Confirmar uso das entidades antes (90 dias).
- [ ] T35 **[B]** Réplica TradeFlow: Promotoras — inscrição, aprovação e links (Base44: src/pages/GestaoPromotoras.jsx, PromotoraInscricao.jsx; funções inscreverPromotora, aprovarPromotora, gerarLinkPromotora, validarTokenPromotora).
- [ ] T36 **[B]** Réplica TradeFlow: Avaliações de supervisores e semanais (Base44: AvaliacaoSupervisores.jsx, AvaliacaoSupervisor.jsx, AvaliacoesSemanais.jsx; funções registrarAvaliacaoSupervisor, avaliacaoSupervisorGerir, avaliacaoSemanalEquipa).
- [ ] T37 **[C]** Réplica TradeFlow: Painel do supervisor e confirmações (Base44: SupervisorPortal.jsx, ConfirmacoesSupervisor.jsx, PainelAtribuicoesConfirmar.jsx; funções carregarPainelSupervisorSeguro, gerirEquipeSupervisor, decidirPedidoSupervisor, gerirAtribuicoesLojas).
- [ ] T38 **[C]** Réplica TradeFlow: Visibilidade PDV / merchandising (Base44: Vis_AppMerchandising.jsx, Vis_VisitaCampo.jsx, VisibilidadePDV*.jsx; funções vis*). Confirmar uso (Vis_Visita 2026-10-12).
- [ ] T39 **[B]** Réplica TradeFlow: Rotinas agendadas de negócio (prazos, vencimentos, contrato pré-pago/fim de contrato, cobrança diária de pendências, fecho de pontos e faltas, geração de roteiros fixos): regras puras testadas; o agendador é decisão do dono. Ver lista em docs/paridade/tradeflow.md.
- [ ] T40 **[B]** Réplica TradeFlow: Campanhas e apresentação do promotor (Base44: CampanhasGamificacao.jsx, ApresentacaoPromotor.jsx; funções campanhasGerir, campanhasVotar, gerarApresentacaoPromotor). Baixa prioridade.

### Onda 3b — criadas pela T9b (app Campo, faixa C; unir sempre com a tarefa do TradeFlow indicada)
- [ ] T41 **[C]** Réplica TradeFlow: Ações de campo, alocação, escala e inscrição (Acao 12-06, AlocacaoAcao, EscalaAcao, LinkAcao, Promotora; unir com T17). Base44 (app Campo 6ac6103d8b0c69224d2a9f1e): src/pages/Acoes.jsx, AcaoDetalhe.jsx, GestaoPromotorasCampo.jsx, Promotoras.jsx, CentralConfiguracao.jsx, InscricaoAcao.jsx, AcaoCampoPublico.jsx; funções gerarEscalaAcao, substituirEquipeCampo, gerirLinksAcao.
- [ ] T42 **[C]** Réplica TradeFlow: Presença e ponto de ação (RegistroPresencaAcao hoje, AcaoPonto, PontoAcao, AutorizacaoCheckinCampo; unir com T15). Base44: PontoDigital.jsx, ValidarPresencas.jsx, MeuDiaSupervisor.jsx; funções presencaAcao, pontoDigitalCampo, presencaSupervisorCampo; workflow Fecho Automatico Ponto 2359.
- [ ] T43 **[C]** Réplica TradeFlow: Cupões e vouchers (MovimentoCupao hoje, FaturaTroca, ParticipanteVoucher, PedidoCorrecaoCupao, ErroCupaoDetectado, PendenciaCupao, TentativaTrocaRecusadaCampo, MecanicaVoucher). Base44: CupoesCampo.jsx, CorretorCupoes.jsx, RelatorioCupoes.jsx, RelatorioLojasCupons.jsx, AuditoriaVouchers.jsx; funções cupoesCampo, campanhaVouchers, corretorCupoesIA; regras em base44/shared/cupoesTroca.ts, saldoCupoes.ts, cupoesIntegridade.ts, cowbellMecanica.ts (ler as regras puras primeiro). Dividir em partes (regras de saldo e troca; correção; relatórios).
- [ ] T44 **[C]** Réplica TradeFlow: Diário e execução do dia (RegistroDiarioCampo hoje, ExecucaoRoteiroCampo, FotoAcao, ProvaCampo, ObservacaoCampo, SolicitacaoMaterial, TarefaDiariaCampo, EventoPerformanceCampo). Base44: DiarioCampo.jsx, MinhasAtividades.jsx, GaleriaCampo.jsx; funções diarioCampo, execucaoCampo, gerirObservacoesCampo, gerirMateriaisCampo, gerirTarefasDiariasCampo, fotosAcaoCampo.
- [ ] T45 **[C]** Réplica TradeFlow: Stock e preços de loja (ContagemStockCampo 12-06, EstoqueLojaItem 11-25, PrecoLojaCampo 12-05, PedidoReposicaoLoja 11-13; unir com T16). Base44: funções estoqueLoja, contagemStockCampo, precoLojaCampo; regras em base44/shared/estoqueCampo.ts.
- [ ] T46 **[C]** Réplica TradeFlow: Pesquisa semanal e do consumidor (PesquisaSemanalCampo, PerguntaPesquisaSemanal, RespostaPesquisaSemanal, PlanoAcaoPesquisa, BancoPerguntaPesquisa, PesquisaConsumidor, todos hoje ou 12-02). Base44: PesquisaSemanalAdmin.jsx; funções pesquisaCampo, pesquisaConsumidorCampo; base44/shared/pesquisaFuncao.ts.
- [ ] T47 **[C]** Réplica TradeFlow: Ranking, destaques, selos e reconhecimento (DestaqueDiarioCampo hoje, SeloConquistaCampo, SeloGamificado, ReconhecimentoPeer, PerfilPerformanceCampo hoje). Base44: Ranking.jsx, RankingDiario.jsx, Destaques.jsx, SelosGamificados.jsx, MeuPainel.jsx; funções rankingCampo, rankingDiarioCampo, selosCampo, premiarSelosGamificados, destaqueDiarioCampo; workflow Destaque Automatico Diario; base44/shared/selosCampo.ts, performanceCampo.ts.
- [ ] T48 **[C]** Réplica TradeFlow: Formação do campo e quizzes (TentativaQuizCampo hoje, PerguntaQuizCampo, TentativaQuizCowbell, PerguntaQuizCowbell, quizzes Café Angola; TreinamentoCampo 10-08). Base44: TreinamentosCampo.jsx, TreinamentoDiario.jsx, TreinamentoProdutosCowbell.jsx, TreinamentoCafeAngola.jsx, TreinamentoCatalogo.jsx, DiplomasTreinamentos.jsx, VerificarDiploma.jsx; funções treinamentoCampo, treinamentoDiarioCampo, diplomasTreinamentos; workflow Treinamento Diario Campo. Unir com T25.
- [ ] T49 **[C]** Réplica TradeFlow: Painel do cliente, acessos e gestão de empresa (SessaoPainelCliente, LogAcessoLink, CodigoAcessoCampo hoje, LinkGestaoEmpresaCampo, PedidoAcessoCampo, ContaSemPerfilCampo, PessoaGestao, EmpresaCampo). Base44: PainelCliente.jsx, PainelClienteApp.jsx, AcessosCodigos.jsx, GestaoEmpresaCampoLink.jsx, GestaoWFCR.jsx, QRHandler.jsx; funções painelClienteAcesso, carregarPainelClienteCampo, gerirCodigosAcessoCampo, gestaoEmpresasCampo, acessoCampo; base44/shared/clienteToken.ts, painelSessao.ts. Cuidado: segurança de tokens e escopo por cliente.
- [ ] T50 **[C]** Réplica TradeFlow: Guias, avisos, configuração e erros (GuiaSemanaCampo, GuiaSlideCampo, ExposicaoGuiaCampo hoje, AvisoCampo, MensagemSupervisorCampo, ConfiguracaoNavegacao, ConfiguracaoSistemaCampo, LogConfiguracaoCampo, SystemErrorLogCampo hoje, PlaybookExecucao). Base44: ComoPreencher.jsx, GuiaPromotora.jsx, FichasFuncao.jsx, CentralConfiguracao.jsx; funções configurarCampo, guiaExposicaoCampo, enviarAvisoFlowCampo, erroCampo, playbookExecucaoCampo; workflow Lembrete Fecho Acao. Baixa prioridade.
- [ ] T51 **[C]** Réplica TradeFlow: TV TradeFlow e campanha Cowbell (SessaoTVTradeFlow, CanalTVTradeFlow, ConteudoTVCowbell hoje, AnuncioTVCowbell, CurtidaTVCowbell). Base44: TVTradeFlow.jsx, CampanhaCowbell.jsx, PainelCampanhaCowbell.jsx; funções estudioTVTradeFlow, tvTradeFlowFeed, flowTVCampo. Baixa prioridade; ver com o dono se continua em uso.

### Onda 4 — baixa prioridade e o que depende do dono
- [ ] T26 **[B]** Réplica TradeFlow: Inteligência de mercado (ProdutoConcorrente hoje, InteligenciaConcorrente 2026-12-06; não existem). Base44: src/pages/MarketIntelligence.jsx.
- [ ] T29 **[C]** Réplica TradeFlow: Sortido da rede (SortidoRede, 2026-10-23; não existe). Base44: src/pages/SortidoRede.jsx.
- [ ] T32 **[B]** Réplica TradeFlow: Rede social interna (PostRedeSocial, StoryRedeSocial, hoje; não existem; baixa prioridade). Base44: src/pages/RedeSocial.jsx.
- [ ] T33 **[DONO]** Réplica TradeFlow: Carteira e botão de pânico (Wallet, hoje; não existe; confirmar com o dono antes: envolve valores). Base44: src/pages/Wallet.jsx e BotaoPanico.jsx.
- [ ] T8 **[DONO]** Primeira carga de dados no Turso de produção (feita com a sessão principal, com relatório de validação antes).
