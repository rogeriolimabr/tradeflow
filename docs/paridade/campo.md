# Paridade: app Campo (appId 6ac6103d8b0c69224d2a9f1e)

Inventário T9b, 2026-12-07/08, só leitura no Base44. Janela de uso: 90 dias, ou seja, alterações desde 2026-09-08.

## Totais encontrados
- Entidades: 119 (base44/entities, com User); medidas as 119
- Páginas: cerca de 66 (src/pages)
- Funções: cerca de 100 (base44/functions)
- Módulos partilhados: 38 (base44/shared)
- Workflows agendados: 5 (Treinamento Diario Campo, Lembrete Fecho Acao, Fecho Automatico Ponto 2359, Destaque Automatico Diario, Gate Modulos Acao Cowbell)
- Agentes: 3 (flow_promotora, flow_usuario, ia_proprietario); e-mails: 2

## Leitura do resultado
- Entidades com registos nos últimos 90 dias: 91; vazias: 28.
- Audit* (AuditProject, AuditWave, AuditSKU, AuditStore), alteradas todas em 2026-11-16, são dados de demonstração (páginas Audit* filtram por nome DEMO): não migrar.
- As páginas do Campo falam quase só com funções de backend (base44/functions), não com entidades diretas; por isso as tarefas abaixo apontam também a função.
- Coincidências com o app TradeFlow: Acao (T17), Venda (T10), Vencimento/Reabastecimento não existem aqui. Quem pegar a T41 unifica com a T17.

## Entidades (mais recente primeiro)

| Entidade | Último registo alterado | Usada nos últimos 90 dias | No TradeFlow novo | Recurso novo | Página Base44 |
|---|---|---|---|---|---|
| RegistroDiarioCampo | 2026-12-07 | sim | não | — | DiarioCampo.jsx |
| AcaoPonto | 2026-12-07 | sim | não | — | — |
| FaturaTroca | 2026-12-07 | sim | não | — | CupoesCampo.jsx |
| ParticipanteVoucher | 2026-12-07 | sim | não | — | AuditoriaVouchers.jsx |
| SystemErrorLogCampo | 2026-12-07 | sim | não | — | — |
| FotoAcao | 2026-12-07 | sim | parcial | campo/fotos | GaleriaCampo.jsx |
| ExposicaoGuiaCampo | 2026-12-07 | sim | não | — | — |
| SolicitacaoMaterial | 2026-12-07 | sim | não | — | — |
| RegistroPresencaAcao | 2026-12-07 | sim | parcial | campo/ponto | PontoDigital.jsx, ValidarPresencas.jsx |
| PerfilUsuarioCampo | 2026-12-07 | sim | parcial | acesso/usuarios | FichasFuncao.jsx |
| DestaqueDiarioCampo | 2026-12-07 | sim | não | — | — |
| LogAcessoLink | 2026-12-07 | sim | não | — | — |
| MovimentoCupao | 2026-12-07 | sim | não | — | CupoesCampo.jsx |
| PerguntaQuizCampo | 2026-12-07 | sim | não | — | — |
| PerfilPerformanceCampo | 2026-12-07 | sim | não | — | — |
| SessaoTVTradeFlow | 2026-12-07 | sim | não | — | — |
| ExecucaoRoteiroCampo | 2026-12-07 | sim | parcial | campo/roteiros | DiarioCampo.jsx |
| ConteudoTVCowbell | 2026-12-07 | sim | não | — | — |
| CodigoAcessoCampo | 2026-12-07 | sim | não | — | — |
| PedidoCorrecaoCupao | 2026-12-07 | sim | não | — | CorretorCupoes.jsx |
| LinkAcao | 2026-12-07 | sim | não | — | — |
| ProvaCampo | 2026-12-07 | sim | não | — | — |
| PesquisaConsumidor | 2026-12-07 | sim | não | — | — |
| Venda | 2026-12-07 | sim | parcial | campo/vendas | DiarioCampo.jsx |
| PesquisaSemanalCampo | 2026-12-07 | sim | parcial | campo/levantamentos | PesquisaSemanalAdmin.jsx |
| CanalTVTradeFlow | 2026-12-07 | sim | não | — | — |
| EventoPerformanceCampo | 2026-12-07 | sim | não | — | — |
| PerguntaPesquisaSemanal | 2026-12-07 | sim | parcial | campo/levantamentos | PesquisaSemanalAdmin.jsx |
| PerguntaQuizCowbell | 2026-12-06 | sim | não | — | — |
| AlocacaoAcao | 2026-12-06 | sim | não | — | GestaoPromotorasCampo.jsx, CentralConfiguracao.jsx |
| LogConfiguracaoCampo | 2026-12-06 | sim | não | — | — |
| TentativaTrocaRecusadaCampo | 2026-12-06 | sim | não | — | — |
| Promotora | 2026-12-06 | sim | parcial | organizacao/colaboradores | Promotoras.jsx, GestaoPromotorasCampo.jsx |
| Acao | 2026-12-06 | sim | não (ver T17) | — | Acoes.jsx, AcaoDetalhe.jsx |
| TentativaQuizCampo | 2026-12-06 | sim | não | — | — |
| TentativaQuizCowbell | 2026-12-06 | sim | não | — | — |
| ContagemStockCampo | 2026-12-06 | sim | não | — | (função contagemStockCampo) |
| PerguntaQuizCafeAngola | 2026-12-06 | sim | não | — | — |
| MensagemSupervisorCampo | 2026-12-05 | sim | não | — | — |
| SeloConquistaCampo | 2026-12-05 | sim | não | — | — |
| PedidoAcessoCampo | 2026-12-05 | sim | não | — | — |
| PrecoLojaCampo | 2026-12-05 | sim | parcial | campo/levantamentos | — |
| ObservacaoCampo | 2026-12-05 | sim | não | — | — |
| EscalaAcao | 2026-12-05 | sim | não | — | CentralConfiguracao.jsx |
| ContaSemPerfilCampo | 2026-12-05 | sim | não | — | — |
| PlaybookExecucao | 2026-12-05 | sim | não | — | — |
| User | 2026-12-05 | sim | sim | acesso/usuarios | — |
| ConfiguracaoSistemaCampo | 2026-12-04 | sim | não | — | — |
| ReconhecimentoPeer | 2026-12-04 | sim | não | — | — |
| ErroCupaoDetectado | 2026-12-04 | sim | não | — | — |
| AnuncioTVCowbell | 2026-12-04 | sim | não | — | — |
| TarefaDiariaCampo | 2026-12-04 | sim | não | — | — |
| DotzLogCampo | 2026-12-03 | sim | não | — | — |
| CurtidaTVCowbell | 2026-12-03 | sim | não | — | — |
| PontoAcao | 2026-12-03 | sim | não | — | — |
| RespostaPesquisaSemanal | 2026-12-02 | sim | parcial | campo/levantamentos | — |
| LinkGestaoEmpresaCampo | 2026-12-02 | sim | não | — | — |
| Midia | 2026-12-02 | sim | não | — | — |
| RotaSupervisorCampo | 2026-12-02 | sim | não | — | — |
| ConfiguracaoNavegacao | 2026-12-02 | sim | não | — | — |
| GuiaSlideCampo | 2026-12-02 | sim | não | — | — |
| AvaliacaoSupervisao | 2026-12-02 | sim | não | — | AvaliacoesSupervisao.jsx |
| PlanoAcaoPesquisa | 2026-12-02 | sim | não | — | — |
| BancoPerguntaPesquisa | 2026-12-02 | sim | não | — | — |
| AvisoCampo | 2026-12-02 | sim | não | — | — |
| GuiaSemanaCampo | 2026-12-02 | sim | não | — | — |
| SeloGamificado | 2026-12-02 | sim | não | — | SelosGamificados.jsx |
| PendenciaCupao | 2026-12-01 | sim | não | — | — |
| SessaoPainelCliente | 2026-12-01 | sim | não | — | — |
| PessoaGestao | 2026-11-27 | sim | não | — | GestaoWFCR.jsx |
| AutorizacaoCheckinCampo | 2026-11-26 | sim | não | — | — |
| VisitaLoja | 2026-11-25 | sim | parcial | campo/visitas | — |
| MecanicaVoucher | 2026-11-25 | sim | não | — | — |
| TentativaQuizCafeAngola | 2026-11-25 | sim | não | — | — |
| EstoqueLojaItem | 2026-11-25 | sim | não | — | (função estoqueLoja) |
| RoteiroItem | 2026-11-24 | sim | parcial | campo/roteiros | — |
| AutorizacaoMidiaCampo | 2026-11-21 | sim | não | — | — |
| MaterialPromotora | 2026-11-20 | sim | não | — | — |
| ProdutoCampo | 2026-11-20 | sim | parcial | catalogo/produtos | Promotoras.jsx |
| EmpresaCampo | 2026-11-20 | sim | parcial | organizacao/empresas | GestaoWFCR.jsx |
| StoreAssignment | 2026-11-16 | sim | não | — | — |
| AuditWave | 2026-11-16 | sim | não | — | — |
| AuditProject | 2026-11-16 | sim | não | — | — |
| AuditSKU | 2026-11-16 | sim | não | — | — |
| AuditStore | 2026-11-16 | sim | não | — | — |
| FichaFuncao | 2026-11-15 | sim | não | — | — |
| PedidoReposicaoLoja | 2026-11-13 | sim | não | — | — |
| Material | 2026-11-09 | sim | não | — | — |
| TreinamentoCampo | 2026-10-08 | sim | não | — | — |
| DotzConfigCampo | 2026-10-07 | sim | não | — | — |
| RegraPontuacaoCampo | 2026-10-07 | sim | não | — | — |
| ActionPlan | vazia | não (vazia) | — | — | — |
| IndicacaoTreinamentoCampo | vazia | não (vazia) | — | — | — |
| SubstituicaoAcaoCampo | vazia | não (vazia) | — | — | — |
| ChecklistProjeto | vazia | não (vazia) | — | — | — |
| EvidenceAsset | vazia | não (vazia) | — | — | — |
| ChecklistTarefa | vazia | não (vazia) | — | — | — |
| LogExportacao | vazia | não (vazia) | — | — | — |
| ChecklistTarefaHistorico | vazia | não (vazia) | — | — | — |
| AvaliacaoPromotora | vazia | não (vazia) | — | — | AvaliacoesSupervisao.jsx |
| TesteFreelancer | vazia | não (vazia) | — | — | — |
| QualityReview | vazia | não (vazia) | — | — | — |
| FindingContest | vazia | não (vazia) | — | — | — |
| ContatoCampo | vazia | não (vazia) | — | — | — |
| DotzPlanoMudancaCampo | vazia | não (vazia) | — | — | — |
| StoreVisit | vazia | não (vazia) | — | — | — |
| VisitCost | vazia | não (vazia) | — | — | — |
| FotoPerfilCampo | vazia | não (vazia) | — | — | — |
| SugestaoDotzCampo | vazia | não (vazia) | — | — | — |
| AuditObservation | vazia | não (vazia) | — | — | — |
| RupturaDiariaCampanha | vazia | não (vazia) | — | — | — |
| RecebimentoCupomCampo | vazia | não (vazia) | — | — | — |
| AuditErrorLog | vazia | não (vazia) | — | — | — |
| ChecklistMaterialDiario | vazia | não (vazia) | — | — | — |
| LogAgenteProprietario | vazia | não (vazia) | — | — | — |
| Finding | vazia | não (vazia) | — | — | — |
| Brinde | vazia | não (vazia) | — | — | — |
| PresencaSupervisorCampo | vazia | não (vazia) | — | — | — |
| MidiaCampanha | vazia | não (vazia) | — | — | — |

## Tarefas criadas na FILA
T41 a T51 (todas faixa C, app Campo). Ver FILA.md; cada uma lista páginas e funções do Base44 a ler.
