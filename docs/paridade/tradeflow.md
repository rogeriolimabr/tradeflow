# Paridade: app TradeFlow (appId 6a8e1571ff7707553d5d1667)

Inventário (T9a + T9a2), gerado em 2026-12-07, só leitura no Base44. Janela de uso: 90 dias, ou seja, alterações desde 2026-09-08.

## Totais encontrados
- Entidades: 284 (base44/entities)
- Páginas: cerca de 330 (src/pages)
- Funções: 432 (base44/functions)
- Módulos partilhados: 98 (base44/shared)
- Workflows/automações: 75 (base44/workflows)
- Agentes: 18, conectores: 2, e-mails: 9

## O que foi medido e o que falta
Uso medido (último updated_date) nas 284 entidades (40 na T9a, 244 na T9a2). Funções e workflows estão só listados, sem cruzamento de uso (T9a3). Páginas: cruzadas por entidade principal, não por visitas.  Entidades vazias não têm dados para migrar.

## Entidades medidas (mais recente primeiro)

| Entidade | Último registo alterado | Usada nos últimos 90 dias | No TradeFlow novo | Recurso novo | Página Base44 |
|---|---|---|---|---|---|
| User | 2026-12-07 | sim | sim | acesso/usuarios | — |
| Loja | 2026-12-07 | sim | sim | pdv/lojas | — |
| Produto | 2026-12-07 | sim | sim | catalogo/produtos | — |
| Marca | 2026-12-07 | sim | sim | catalogo/marcas | — |
| Cliente | 2026-12-07 | sim | sim | crm/clientes | — |
| Colaborador | 2026-12-07 | sim | sim | organizacao/colaboradores | ColaboradorDetalhe.jsx |
| RoteiroDiario | 2026-12-07 | sim | parcial | campo/roteiros | Roteiro.jsx |
| Ocorrencia | 2026-12-07 | sim | sim | campo/ocorrencias | Ocorrencias.jsx |
| PontoDigital | 2026-12-07 | sim | parcial | campo/ponto | PontoDigital.jsx |
| PontoEletronico | 2026-12-07 | sim | parcial | campo/ponto | Ponto.jsx |
| CheckDiario | 2026-12-07 | sim | parcial | campo/visitas | CheckDiario.jsx |
| FotoCheck | 2026-12-07 | sim | parcial | campo/fotos | CheckFotografico.jsx / Fotos.jsx |
| Venda | 2026-12-07 | sim | não | — | VendasDiario.jsx |
| Vencimento | 2026-12-07 | sim | não | — | Vencimentos.jsx / RegistroVencimentos.jsx |
| Reabastecimento | 2026-12-07 | sim | não | — | (ver páginas de reposição) |
| PesquisaRepositorPadrao | 2026-12-07 | sim | parcial | campo/levantamentos | PesquisaRepositor.jsx |
| Log_Uso | 2026-12-07 | sim | não | — | RelatoriosUso.jsx (telemetria; baixa prioridade) |
| PrecoConcorrenteLoja | 2026-12-06 | sim | parcial | campo/levantamentos | GuerraPreco.jsx / VendasConcorrencia.jsx |
| Acao | 2026-12-06 | sim | não | — | Acoes.jsx / AcaoDetalhe.jsx |
| Rota | 2026-12-03 | sim | parcial | campo/roteiros | Rotas.jsx |
| Supervisor | 2026-12-04 | sim | parcial | organizacao/colaboradores | SupervisorPortal.jsx |
| Repositor | 2026-12-04 | sim | parcial | organizacao/colaboradores | — |
| Meta | 2026-11-18 | sim | não | — | MetaMensuais.jsx |
| EmpresaCliente | 2026-11-16 | sim | sim | organizacao/empresas | — |
| VendaCampo | 2026-11-16 | sim | não | — | VendasCampo.jsx |
| Contrato | 2026-11-07 | sim | não | — | Contratos.jsx |
| Equipe | 2026-11-06 | sim | sim | organizacao/equipes | — |
| RoteiroFixo | 2026-11-05 | sim | parcial | campo/roteiros | RoteiroFixo.jsx |
| RegistroPonto | 2026-10-19 | sim | parcial | campo/ponto | — |
| AtividadeCRM | 2026-10-21 | sim | sim | crm/interacoes | CRM.jsx |
| Vis_Visita | 2026-10-12 | sim | parcial | campo/visitas | Vis_VisitaCampo.jsx |
| VisitaPromotora | 2026-10-05 | sim | parcial | campo/visitas | ExecutarAcaoPromotora.jsx |
| Promotora | 2026-10-04 | sim | parcial | organizacao/colaboradores | GestaoPromotoras.jsx |
| TradeAcao | 2026-10-01 | sim | não | — | — |
| Pagamento | 2026-09-20 | sim | não | — | Financeiro.jsx |
| Importacao | 2026-09-14 | sim | não | — | ImportarDados.jsx |
| GaleriaFoto | (vazia) | não (vazia) | não | — | GaleriaFotos.jsx |
| VendaPDV | (vazia) | não (vazia) | não | — | — |
| Orcamento | (vazia) | não (vazia) | não | — | Orcamentos.jsx |
| VisitaSupervisor | (vazia) | não (vazia) | não | — | — |

## Workflows (automações) no Base44

- Alerta Falhas IA
- Alerta Novo Usuario
- Cérebro Autônomo
- Relatorio Semanal Uso
- Relatório Diário Automático
- Limpeza Fotos 35 Dias
- Diagnóstico Sadadel Automático
- Recuperação Fecho Pontos
- Otimização Automática Catálogo
- Alerta Visita Pendente Atrasada
- Auto Correção Operacional
- Sincronização Lojas Google Sheets
- Flow Suporte Triagem e Escalacao
- Distribuição Roteiros
- Email Visita Validada
- Relatório Diário Correções WhatsApp
- Reforco Treino Visita Baixa
- Relatorio Automatico
- Loja Historico Visita
- Atualização Após Ocorrência
- Auto Correção Total 10 Min
- Auto Vincular Equipes
- Reforco Resposta Processada
- Limpeza Galeria 48h
- Loja Historico Presenca
- Cobrança Diária Pendências
- Fecho Plano Incentivo Sadadel
- Verificação Protocolos 24h
- Atualização Após Check
- Health Check Automático
- Guardião Blindagem Contínua
- Rotina Operacional Diaria
- Auto Correção Acessos Usuários
- Resumo Operacional Diario Painels
- Relatório Horário WhatsApp
- Pesquisa Semanal IA
- Fecho Automatico Pontos
- Rotina Operacional Semanal
- Sincronização Espelhamento Dados
- Alimentação Automática Rede Social
- Guardião Segurança Diário
- Rede Social IA
- Simulador Testes Diários
- Verificação Cadastros 7 Dias
- Loja Historico Check
- Atualização Após Pedido
- Busca Semanal Treinamentos
- Ata Diária Melhorias
- Sincronização Semanal Dados
- Contratos Pre-Pagos Expiracao
- Prazos Status Automatico
- Atualização Vencimentos
- Feedback Operacional Automatico
- Verificação Expiração Arquivos
- Diagnóstico Pré-Publicação
- Alerta Fim Contrato
- Regeneração IA Diária
- Marcacao Automatica Faltas
- Relatório Mensal Ranking
- Expiração Convidados Diária
- Alerta Real-time Visita Vencida
- Dashboard 12h WhatsApp
- Lembrete Promotores Sem Smartphone
- Debito Diario Wallets
- Verificação Horária Faturas
- Loja Historico Venda
- Digest Diário Supervisores
- On Check Create Briefing
- Guardião Integridade Dados
- Loja Historico Venda Visita
- Apresentação Mensal Promotor
- Geração Diária Roteiros Fixos
- Lembrete Cadastro Foto
- Guardião no Signup
- Progresso Roteiro Check

## Entidades medidas na T9a2 (244, mais recente primeiro)

Coluna "Tarefa": réplica criada na FILA. "—" = técnica/telemetria/IA/segurança/sem páginas de negócio (não se replica; ver nota abaixo). Ninguém dos 244 existe ainda no TradeFlow novo.

| Entidade | Último registo alterado | Usada nos últimos 90 dias | Página Base44 | Tarefa |
|---|---|---|---|---|
| ReflexaoDiariaVisita | 2026-12-07 | sim | — | — |
| Arquivos_Auto_Organizados | 2026-12-07 | sim | — | — |
| Score_Usuario | 2026-12-07 | sim | — | — |
| AtaPresenca | 2026-12-07 | sim | Ponto.jsx / FechadosSistema.jsx / PainelPontosSemGPS.jsx | — |
| NotificacaoApp | 2026-12-07 | sim | — | — |
| LogErrosDeus | 2026-12-07 | sim | — | — |
| RespostaQuiz | 2026-12-07 | sim | Treinamentos.jsx / GestaoCertificados.jsx | T25 |
| AtaMelhoria | 2026-12-07 | sim | AtaDiariaMelhorias.jsx | T24 |
| StoryRedeSocial | 2026-12-07 | sim | — | — |
| PesquisaCampoResposta | 2026-12-07 | sim | — | — |
| CandidatoWFCR | 2026-12-07 | sim | — | — |
| PostRedeSocial | 2026-12-07 | sim | RedeSocial.jsx | T32 |
| Configuracao | 2026-12-07 | sim | — | — |
| Wallet | 2026-12-07 | sim | Wallet.jsx / BotaoPanico.jsx | T33 |
| ApprovalRequest | 2026-12-07 | sim | ConstrutorIA.jsx (ferramenta interna) | — |
| ProdutoConcorrente | 2026-12-07 | sim | MarketIntelligence.jsx | T26 |
| AlertaIntegridade | 2026-12-07 | sim | — | — |
| EspectadorTV | 2026-12-07 | sim | — | — |
| ArranqueDiagnostico | 2026-12-07 | sim | — | — |
| PesquisaSemanalResposta | 2026-12-07 | sim | — | — |
| IncidenteGovernanca | 2026-12-07 | sim | — | — |
| PesquisaConcorrente | 2026-12-07 | sim | ConcorrenciaIA.jsx / VendasConcorrencia.jsx (T16) | — |
| BoaPratica | 2026-12-07 | sim | — | — |
| PesquisaSemanalIA | 2026-12-07 | sim | — | — |
| ResultadoTesteSistema | 2026-12-07 | sim | — | — |
| AuditLog | 2026-12-07 | sim | — | — |
| AtribuicaoConfirmar | 2026-12-07 | sim | — | — |
| AuditoriaProcesso | 2026-12-07 | sim | — | — |
| AvisoAtencao | 2026-12-07 | sim | GestaoAlertas.jsx | T28 |
| LeituraScanner | 2026-12-07 | sim | TelemetriaScanner.jsx (telemetria) | — |
| HistoricoPontuacaoPromotor | 2026-12-07 | sim | — | — |
| DiagnosticoSeguranca | 2026-12-07 | sim | — | — |
| BriefingLog | 2026-12-07 | sim | — | — |
| CasoIntegridade | 2026-12-07 | sim | — | — |
| ConfiguracaoGlobal | 2026-12-07 | sim | — | — |
| InsightIA | 2026-12-07 | sim | — | — |
| SystemErrorLog | 2026-12-07 | sim | — | — |
| UsuarioPermissao | 2026-12-07 | sim | — | — |
| CheckItem | 2026-12-07 | sim | CheckDiario.jsx (T13) | — |
| Log_Trafego | 2026-12-07 | sim | — | — |
| CobrancaPendencia | 2026-12-07 | sim | MinhasPendencias.jsx | T22 |
| ConsumoIA | 2026-12-07 | sim | — | — |
| HistoricoEdicao | 2026-12-07 | sim | — | — |
| PrecoProdutoLoja | 2026-12-07 | sim | — | — |
| SentinelIncidente | 2026-12-07 | sim | — | — |
| SolicitacaoProdutoEAN | 2026-12-06 | sim | — | — |
| DificuldadeUsuario | 2026-12-06 | sim | PainelDificuldades.jsx | T27 |
| InteligenciaConcorrente | 2026-12-06 | sim | MarketIntelligence.jsx | T26 |
| SupportTicket | 2026-12-06 | sim | AdminSuporte.jsx / CentralComunicacao.jsx | T27 |
| ModuloSistema | 2026-12-06 | sim | — | — |
| PesquisaSupervisorConfidencial | 2026-12-05 | sim | — | — |
| FalhaGuardarStock | 2026-12-05 | sim | PainelFalhasStock.jsx | T28 |
| AlertaPreco | 2026-12-05 | sim | GuerraPreco.jsx (T16) | — |
| Treinamento | 2026-12-04 | sim | Treinamentos.jsx / BibliotecaTreinamento.jsx | T25 |
| MissaoDiaria | 2026-12-04 | sim | MissaoDiaria.jsx / PainelMotivador.jsx | T21 |
| Pergunta | 2026-12-04 | sim | — | — |
| FichaCadastro | 2026-12-03 | sim | FichaCadastro.jsx / CrachaDigital.jsx | T23 |
| ExecutiveShareMAFCOM | 2026-12-01 | sim | — | — |
| SentinelAcessoLog | 2026-11-28 | sim | — | — |
| CertificadoCurso | 2026-11-26 | sim | Academia.jsx / GestaoCertificados.jsx | T25 |
| AvaliacaoSemanalOperacional | 2026-11-25 | sim | — | — |
| CatalogoSnapshot | 2026-11-24 | sim | — | — |
| ExportacaoDados | 2026-11-23 | sim | — | — |
| AssinaturaAviso | 2026-11-17 | sim | — | — |
| HistoricoComandos | 2026-11-17 | sim | — | — |
| DicionarioIndicador | 2026-11-16 | sim | — | — |
| ConfiguracaoCliente | 2026-11-16 | sim | — | — |
| ServicoAtivo | 2026-11-16 | sim | Clientes.jsx / Contratos.jsx (T20) | — |
| ConviteEmpresaTradeFlow | 2026-11-16 | sim | — | — |
| Curso | 2026-11-15 | sim | Academia.jsx | T25 |
| FichaFuncao | 2026-11-15 | sim | — | — |
| ValidacaoRejeitada | 2026-11-12 | sim | — | — |
| SolicitacaoVinculoEmpresa | 2026-11-11 | sim | — | — |
| SessionsConfig | 2026-11-10 | sim | — | — |
| PerguntaPesquisaSemanal | 2026-11-10 | sim | — | — |
| InscricaoSessions | 2026-11-10 | sim | — | — |
| Transaction | 2026-11-09 | sim | — | — |
| MetaCampo | 2026-11-09 | sim | — | — |
| ParticipacaoCampanha | 2026-11-08 | sim | — | — |
| MensagemGlobal | 2026-11-08 | sim | — | — |
| Permissao | 2026-11-08 | sim | — | — |
| PermissaoPadraoCargo | 2026-11-08 | sim | — | — |
| CampanhaGamificacao | 2026-11-06 | sim | — | — |
| IncidenteOperacional | 2026-11-06 | sim | RegistroIncidentes.jsx / CentroSeguranca.jsx | T30 |
| PlanoIncentivo | 2026-11-05 | sim | PlanoIncentivoPage.jsx | T31 |
| PremioIncentivo | 2026-11-05 | sim | — | — |
| VersionRegistry | 2026-11-04 | sim | — | — |
| EdicaoApp | 2026-11-03 | sim | — | — |
| FeatureFlag | 2026-10-30 | sim | — | — |
| TestMatrix | 2026-10-30 | sim | — | — |
| AprendizadoOperacao | 2026-10-28 | sim | — | — |
| AlertaSeguranca | 2026-10-27 | sim | — | — |
| SentinelVerificacao | 2026-10-27 | sim | — | — |
| Auditoria | 2026-10-26 | sim | — | — |
| Sugestao | 2026-10-26 | sim | — | — |
| AnuncioInterno | 2026-10-26 | sim | — | — |
| SortidoRede | 2026-10-23 | sim | SortidoRede.jsx | T29 |
| GestorAcesso | 2026-10-20 | sim | — | — |
| PreCadastroConviteEmpresa | 2026-10-19 | sim | — | — |
| SystemDataIntegrityRule | 2026-10-19 | sim | — | — |
| Vis_Membro | 2026-10-19 | sim | — | — |
| AutomacaoOperacional | 2026-10-19 | sim | — | — |
| RelatorioDiarioAcao | 2026-10-19 | sim | — | — |
| CerebroBaseConhecimento | 2026-10-19 | sim | — | — |
| AnaliseCorrecaoIA | 2026-10-17 | sim | — | — |
| Vis_Ordem | 2026-10-13 | sim | — | — |
| Vis_LogMembro | 2026-10-12 | sim | — | — |
| FuncionarioWfcr | 2026-10-09 | sim | — | — |
| FuncaoUsuario | 2026-10-08 | sim | — | — |
| ServicoCatalogo | 2026-10-07 | sim | — | — |
| Vis_LogAtivacao | 2026-10-07 | sim | — | — |
| Vis_ConfigEmpresa | 2026-10-07 | sim | — | — |
| ProcessoRecrutamento | 2026-10-06 | sim | — | — |
| ApresentacaoPromotor | 2026-10-05 | sim | — | — |
| AcaoTrade | 2026-10-04 | sim | — | — |
| SystemDataAuditSnapshot | 2026-10-04 | sim | — | — |
| Correcao | 2026-10-01 | sim | — | — |
| TradeDicionario | 2026-10-01 | sim | — | — |
| TradePdvOrganizado | 2026-10-01 | sim | — | — |
| SessaoTreinamento | 2026-10-01 | sim | — | — |
| TradeFaturaLinkada | 2026-10-01 | sim | — | — |
| TradeAuditoria | 2026-10-01 | sim | — | — |
| Relatorios_Semanais | 2026-10-01 | sim | — | — |
| TradeLotes | 2026-10-01 | sim | — | — |
| AvaliacaoEquipe | 2026-10-01 | sim | — | — |
| TradeEquipeWfcr | 2026-10-01 | sim | — | — |
| ConfiguracaoOperacional | 2026-10-01 | sim | — | — |
| TradeCliente | 2026-10-01 | sim | — | — |
| MaterialTreinamento | 2026-10-01 | sim | — | — |
| HistoricoAtribuicao | 2026-09-30 | sim | — | — |
| Localizacao | 2026-09-26 | sim | — | — |
| Planograma | 2026-09-23 | sim | — | — |
| AcaoPromocional | 2026-09-22 | sim | — | — |
| ConsolidacaoHistorico | 2026-09-22 | sim | — | — |
| Projeto | 2026-09-22 | sim | — | — |
| Apresentacao | 2026-09-22 | sim | — | — |
| PontoExtra | 2026-09-22 | sim | — | — |
| Metricas_Ganhos | 2026-09-21 | sim | — | — |
| PoliticaDados | 2026-09-20 | sim | — | — |
| DuplicidadeDetectada | 2026-09-20 | sim | — | — |
| MetaFinanceira | 2026-09-20 | sim | — | — |
| Correcoes_Manuais_Importacao | 2026-09-16 | sim | — | — |
| Aprendizado_IA_Correcoes | 2026-09-16 | sim | — | — |
| PedidoServico | 2026-09-14 | sim | — | — |
| ServicoContratadoEmpresa | 2026-09-14 | sim | — | — |
| TradeSpyConfig | 2026-09-14 | sim | — | — |
| Indicacao | 2026-09-14 | sim | — | — |
| PlanilhaDado | 2026-09-14 | sim | — | — |
| TradePoolFuncionario | 2026-09-11 | sim | — | — |
| Divergencias_Resolvidas | 2026-09-08 | sim | — | — |
| ServicoPorCargo | 2026-09-08 | sim | — | — |
| FuncaoCargo | 2026-09-08 | sim | — | — |
| FamiliaCliente | 2026-09-08 | sim | — | — |
| Servico | 2026-09-05 | não | — | — |
| AvisoIntegridadeUsuario | (vazia) | não (vazia) | — | — |
| GrupoSocial | (vazia) | não (vazia) | — | — |
| PedidoAjudaEquipa | (vazia) | não (vazia) | — | — |
| MaterialPOP | (vazia) | não (vazia) | — | — |
| Vis_Ativo | (vazia) | não (vazia) | — | — |
| RelatorioCampanha | (vazia) | não (vazia) | — | — |
| MissaoFreelance | (vazia) | não (vazia) | — | — |
| RevisaoVinculoUsuario | (vazia) | não (vazia) | — | — |
| Resgate | (vazia) | não (vazia) | — | — |
| Candidatos | (vazia) | não (vazia) | — | — |
| AtividadeSazonal | (vazia) | não (vazia) | — | — |
| ServicosAvulsosWFCR | (vazia) | não (vazia) | — | — |
| Vis_MetaMerchandising | (vazia) | não (vazia) | — | — |
| VideosApresentacao | (vazia) | não (vazia) | — | — |
| LegalDocs | (vazia) | não (vazia) | — | — |
| ProgressoTreinamento | (vazia) | não (vazia) | — | — |
| Vis_Oportunidade | (vazia) | não (vazia) | — | — |
| Arquivos_Temporarios | (vazia) | não (vazia) | — | — |
| AmizadeRede | (vazia) | não (vazia) | — | — |
| RegistroAtivacao | (vazia) | não (vazia) | — | — |
| TransferenciaDados | (vazia) | não (vazia) | — | — |
| TradeSpyLog | (vazia) | não (vazia) | — | — |
| PesquisaSatisfacao | (vazia) | não (vazia) | — | — |
| Vis_ProdutoLevantamento | (vazia) | não (vazia) | — | — |
| TokenTreinamento | (vazia) | não (vazia) | — | — |
| VideoDemoServicos | (vazia) | não (vazia) | — | — |
| Vis_Concorrente | (vazia) | não (vazia) | — | — |
| ExecutiveShareEmpresa | (vazia) | não (vazia) | — | — |
| ColaboradorRH | (vazia) | não (vazia) | — | — |
| Protocolo | (vazia) | não (vazia) | — | — |
| AlteracaoEstoque | (vazia) | não (vazia) | — | — |
| PerguntaTreinamento | (vazia) | não (vazia) | — | — |
| CheckFotografico | (vazia) | não (vazia) | — | — |
| AssinaturaAta | (vazia) | não (vazia) | — | — |
| OrientacaoDesempenho | (vazia) | não (vazia) | — | — |
| MensagemProgramada | (vazia) | não (vazia) | — | — |
| Leilao | (vazia) | não (vazia) | — | — |
| SombraAudio | (vazia) | não (vazia) | — | — |
| Vis_Controlo | (vazia) | não (vazia) | — | — |
| Vis_MaterialMovimento | (vazia) | não (vazia) | — | — |
| Log_Exclusao_Arquivos | (vazia) | não (vazia) | — | — |
| PlanoAcaoPesquisa | (vazia) | não (vazia) | — | — |
| ReforcoVisitaBaixa | (vazia) | não (vazia) | — | — |
| DashboardPersonalizado | (vazia) | não (vazia) | — | — |
| DocumentoAssinatura | (vazia) | não (vazia) | — | — |
| Vis_PedidoPDV | (vazia) | não (vazia) | — | — |
| MensagemChat | (vazia) | não (vazia) | — | — |
| HistoricoProdutoLoja | (vazia) | não (vazia) | — | — |
| AvaliacaoSupervisor | (vazia) | não (vazia) | — | — |
| FichaPapel | (vazia) | não (vazia) | — | — |
| ImportacaoBruta | (vazia) | não (vazia) | — | — |
| AtestadoMedico | (vazia) | não (vazia) | — | — |
| SolicitacaoAcao | (vazia) | não (vazia) | — | — |
| TradeAlocacaoContrato | (vazia) | não (vazia) | — | — |
| Vozes_Simulador | (vazia) | não (vazia) | — | — |
| Simulacoes_Apresentacao | (vazia) | não (vazia) | — | — |
| ContratosPrePagosWFCR | (vazia) | não (vazia) | — | — |
| Vis_Aplicacao | (vazia) | não (vazia) | — | — |
| PacotePromocional | (vazia) | não (vazia) | — | — |
| VotoCampanha | (vazia) | não (vazia) | — | — |
| PrecoSugerido | (vazia) | não (vazia) | — | — |
| DespesaAcao | (vazia) | não (vazia) | — | — |
| CheckFotoItem | (vazia) | não (vazia) | — | — |
| VagaFreelance | (vazia) | não (vazia) | — | — |
| SocialMidia | (vazia) | não (vazia) | — | — |
| ConfiguracaoRotulos | (vazia) | não (vazia) | — | — |
| PortfolioEsperadoPorLoja | (vazia) | não (vazia) | — | — |
| Vis_AtribuicaoLojas | (vazia) | não (vazia) | — | — |
| RespostaAjudaEquipa | (vazia) | não (vazia) | — | — |
| Pastas_Por_Cadastro | (vazia) | não (vazia) | — | — |
| MensagemGrupo | (vazia) | não (vazia) | — | — |
| Vis_MaterialCatalogo | (vazia) | não (vazia) | — | — |
| Indicador | (vazia) | não (vazia) | — | — |
| NotificacaoEscalonada | (vazia) | não (vazia) | — | — |
| DisparoMensagem | (vazia) | não (vazia) | — | — |
| VisitaBacia | (vazia) | não (vazia) | — | — |
| MensagemPrivada | (vazia) | não (vazia) | — | — |
| ValidacaoPontoMerito | (vazia) | não (vazia) | — | — |
| SlaConfig | (vazia) | não (vazia) | — | — |
| RelocacaoLog | (vazia) | não (vazia) | — | — |
| InscricaoTreinamento | (vazia) | não (vazia) | — | — |
| ControloProprietario | (vazia) | não (vazia) | — | — |
| ProducaoAudioVideo | (vazia) | não (vazia) | — | — |
| PanicRequest | (vazia) | não (vazia) | — | — |
| ChatUniversal | (vazia) | não (vazia) | — | — |
| Vis_Levantamento | (vazia) | não (vazia) | — | — |
| ProgressoCurso | (vazia) | não (vazia) | — | — |
| AjudaTopico | (vazia) | não (vazia) | — | — |
| PedidoDashboard | (vazia) | não (vazia) | — | — |
| VideoEquipaTV | (vazia) | não (vazia) | — | — |

Resumo: 153 entidades usadas nos últimos 90 dias, 90 vazias, 1 sem alterações no período.

Nota: muitas das usadas são técnicas (Log_Trafego, SystemErrorLog, LogErrosDeus, AuditLog, ConsumoIA, InsightIA, BriefingLog, ResultadoTesteSistema, Sentinel*, DiagnosticoSeguranca, IncidenteGovernanca, CasoIntegridade, HistoricoEdicao, ArranqueDiagnostico, EspectadorTV, Score_Usuario, HistoricoPontuacaoPromotor, ConfiguracaoGlobal, Configuracao, NotificacaoApp, UsuarioPermissao, Permissao…). Não têm página de negócio própria e não entram em tarefas de réplica; o dono decide mais tarde se algum se migra.

Páginas cruzadas por grep das entidades em src/pages (120 ocorrências, T9a2). Funções (432) e workflows (75) ainda sem cruzamento: T9a3.

## Funções (T9a3, só leitura; 2026-12-08)
Método: das 432 funções em base44/functions, 170 são chamadas por páginas (`base44.functions.invoke`, src/pages). As restantes (262) são de automação, migração/correção única, diagnóstico ou auditoria e não se replicam como função: o que fazem passa a ser regra do servidor novo (travas nos recursos) ou rotina agendada. Funções de correção única (corrigir*, migrar*, backfill*, fix*, normalizar*, popular*) não se replicam.

### Funções de negócio usadas pelas páginas, por tarefa de réplica
| Tarefa | Funções a respeitar (travas a listar no PR) |
|---|---|
| T10 Vendas | registrarVendaCampoSeguro (feita), registrarPrecosLoja, calcularAtribuicaoVendas (AtribuicaoVendas.jsx), auditarAcessoVendasCampo |
| T13 Check diário | guardarStockValidado, salvarReflexaoVisita, atribuirResponsavelPrazo, verificarOcorrenciaDuplicada, carregarDetalheCheck, assinarFotosVisita |
| T14 Roteiros | pedirRoteiroSupervisor; workflows Geração Diária Roteiros Fixos, Distribuição Roteiros |
| T15 Ponto | baterPontoServidor, resolverCadastroPonto, anularFaltaPonto, consultarPontosDiariosSeguro, justificarFechoAutomatico; workflows Fecho Automatico Pontos, Marcacao Automatica Faltas, Recuperação Fecho Pontos |
| T17 Ações | gerirAcao, gerarLinkAcaoCampo, gerarLinkGestaoAcao, validarTokenAcaoCampo, validarTokenGestaoAcao, registrarCheckInCampo, finalizarCheckOutCampo, verificarFaturasCampo, consultarLinksAcaoAutorizados |
| T19 Metas | sugerirMetasDinamicas |
| T21 Missão diária | processarConclusaoTarefaGamificada |
| T22 Pendências (feita) | workflow Cobrança Diária Pendências (função cobrancaDiariaPendencias) ainda por replicar |
| T24 Ata | gerarAtaDiariaMelhorias |
| T25 Formação | emitirCertificadoCurso, gestaoCertificados, buscarTreinamentosAutomaticos |
| T26 Mercado | mercadoInteligencia, mercadoExportar |
| T31 Incentivo | calcularRankingIncentivo; workflow Fecho Plano Incentivo |
| T32 Rede social | criarPostRedeSocial, acessarPostRedeSocial, responderRedeSocialIA, alimentarRedeSocialAutomatica |
| T33 Carteira (dono) | debitoDiarioWallets, recarregarWallet, aprovarRecarga |

### Rotinas agendadas (workflows) com regra de negócio a replicar
Prazos Status Automatico, Atualização Vencimentos, Alerta Visita Pendente Atrasada, Contratos Pre-Pagos Expiracao, Alerta Fim Contrato, Cobrança Diária Pendências, Geração Diária Roteiros Fixos, Fecho Automatico Pontos, Marcacao Automatica Faltas. Os outros (relatórios WhatsApp/e-mail, auto-correção, guardiões, IA, simuladores, espelhamento) ficam fora: não são regra de negócio.

### Páginas com funções próprias sem tarefa até agora (criadas T34–T40)
Recrutamento/candidaturas, promotoras (inscrição, aprovação, links), avaliações de supervisores, painel do supervisor e confirmações, visibilidade PDV, apresentação do promotor, campanhas, Sessions. Uso das entidades correspondentes deve ser confirmado na tarefa antes de construir (critério dos 90 dias).
