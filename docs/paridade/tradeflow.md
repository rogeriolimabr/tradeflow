# Paridade: app TradeFlow (appId 6a8e1571ff7707553d5d1667)

Inventário PARCIAL (T9a), gerado em 2026-12-07, só leitura no Base44. Janela de uso: 90 dias, ou seja, alterações desde 2026-09-08.

## Totais encontrados
- Entidades: 284 (base44/entities)
- Páginas: cerca de 330 (src/pages)
- Funções: 432 (base44/functions)
- Módulos partilhados: 98 (base44/shared)
- Workflows/automações: 75 (base44/workflows)
- Agentes: 18, conectores: 2, e-mails: 9

## O que foi medido e o que falta
Uso medido (último updated_date) em 40 de 284 entidades, as centrais do negócio. Faltam 244 entidades (maioria de logs, IA, segurança, formação, rede social, gamificação, Vis_*): ficam para a T9a2. Funções e workflows estão só listados, sem cruzamento de uso. Páginas: cruzadas por entidade principal, não por visitas.  Entidades vazias não têm dados para migrar.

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

## Entidades por medir (T9a2)

AvisoIntegridadeUsuario, ReflexaoDiariaVisita, GrupoSocial, PedidoAjudaEquipa, TradePoolFuncionario, PedidoServico, AcaoTrade, SortidoRede, MaterialPOP, Curso, Vis_Ativo, Arquivos_Auto_Organizados, Correcao, RelatorioCampanha, Score_Usuario, ServicoCatalogo, AtaPresenca, MissaoFreelance, RevisaoVinculoUsuario, AssinaturaAviso, Vis_LogAtivacao, Resgate, NotificacaoApp, PlanoIncentivo, Candidatos, LogErrosDeus, PoliticaDados, SystemDataAuditSnapshot, AtividadeSazonal, FichaCadastro, ParticipacaoCampanha, FeatureFlag, ServicosAvulsosWFCR, RespostaQuiz, Correcoes_Manuais_Importacao, Vis_MetaMerchandising, CampanhaGamificacao, AtaMelhoria, Planograma, Aprendizado_IA_Correcoes, DicionarioIndicador, SessionsConfig, TradeDicionario, StoryRedeSocial, PesquisaCampoResposta, CandidatoWFCR, TradePdvOrganizado, SessaoTreinamento, VideosApresentacao, GestorAcesso, MensagemGlobal, PesquisaSupervisorConfidencial, TradeFaturaLinkada, LegalDocs, ProgressoTreinamento, ServicoContratadoEmpresa, FuncionarioWfcr, ExecutiveShareMAFCOM, Localizacao, ConfiguracaoCliente, Vis_Oportunidade, PostRedeSocial, SolicitacaoProdutoEAN, Configuracao, Arquivos_Temporarios, Wallet, TradeSpyConfig, ApresentacaoPromotor, AcaoPromocional, AprendizadoOperacao, AmizadeRede, Auditoria, HistoricoAtribuicao, RegistroAtivacao, Treinamento, ApprovalRequest, PerguntaPesquisaSemanal, TransferenciaDados, TradeSpyLog, PesquisaSatisfacao, EdicaoApp, Vis_ProdutoLevantamento, DificuldadeUsuario, TokenTreinamento, ConsolidacaoHistorico, VideoDemoServicos, Vis_Ordem, Vis_Concorrente, ExecutiveShareEmpresa, Indicacao, FuncaoUsuario, ProdutoConcorrente, AlertaIntegridade, ColaboradorRH, PreCadastroConviteEmpresa, Protocolo, Vis_ConfigEmpresa, TradeAuditoria, CertificadoCurso, AlteracaoEstoque, DuplicidadeDetectada, EspectadorTV, Vis_LogMembro, SentinelAcessoLog, Projeto, AlertaSeguranca, Apresentacao, PerguntaTreinamento, PremioIncentivo, CheckFotografico, ArranqueDiagnostico, AssinaturaAta, PesquisaSemanalResposta, OrientacaoDesempenho, MensagemProgramada, TestMatrix, IncidenteGovernanca, PesquisaConcorrente, BoaPratica, PesquisaSemanalIA, Relatorios_Semanais, AnaliseCorrecaoIA, ResultadoTesteSistema, Leilao, SombraAudio, ValidacaoRejeitada, Vis_Controlo, AuditLog, Permissao, AtribuicaoConfirmar, SolicitacaoVinculoEmpresa, TradeLotes, Vis_MaterialMovimento, InteligenciaConcorrente, Transaction, Log_Exclusao_Arquivos, AuditoriaProcesso, InscricaoSessions, Divergencias_Resolvidas, AvisoAtencao, PlanoAcaoPesquisa, LeituraScanner, ReforcoVisitaBaixa, DashboardPersonalizado, HistoricoPontuacaoPromotor, PontoExtra, Metricas_Ganhos, DocumentoAssinatura, Vis_PedidoPDV, MensagemChat, MissaoDiaria, AvaliacaoSemanalOperacional, SystemDataIntegrityRule, HistoricoProdutoLoja, AvaliacaoSupervisor, Vis_Membro, FichaPapel, ImportacaoBruta, IncidenteOperacional, AtestadoMedico, DiagnosticoSeguranca, SolicitacaoAcao, FalhaGuardarStock, ServicoPorCargo, TradeAlocacaoContrato, AvaliacaoEquipe, Servico, MetaFinanceira, PermissaoPadraoCargo, ExportacaoDados, Vozes_Simulador, BriefingLog, Simulacoes_Apresentacao, ContratosPrePagosWFCR, Vis_Aplicacao, CasoIntegridade, ConfiguracaoGlobal, PacotePromocional, VotoCampanha, PrecoSugerido, MetaCampo, DespesaAcao, TradeEquipeWfcr, InsightIA, CheckFotoItem, SystemErrorLog, SupportTicket, HistoricoComandos, VagaFreelance, SocialMidia, ConfiguracaoRotulos, AutomacaoOperacional, RelatorioDiarioAcao, UsuarioPermissao, PlanilhaDado, ModuloSistema, PortfolioEsperadoPorLoja, FuncaoCargo, CheckItem, Vis_AtribuicaoLojas, ServicoAtivo, RespostaAjudaEquipa, Pastas_Por_Cadastro, MensagemGrupo, FamiliaCliente, Sugestao, AnuncioInterno, ConfiguracaoOperacional, VersionRegistry, Vis_MaterialCatalogo, Indicador, Log_Trafego, NotificacaoEscalonada, AlertaPreco, DisparoMensagem, TradeCliente, ConviteEmpresaTradeFlow, Pergunta, ProcessoRecrutamento, SentinelVerificacao, VisitaBacia, MensagemPrivada, ValidacaoPontoMerito, SlaConfig, CobrancaPendencia, RelocacaoLog, InscricaoTreinamento, CerebroBaseConhecimento, ConsumoIA, ControloProprietario, ProducaoAudioVideo, PanicRequest, FichaFuncao, MaterialTreinamento, ChatUniversal, Vis_Levantamento, ProgressoCurso, HistoricoEdicao, PrecoProdutoLoja, CatalogoSnapshot, SentinelIncidente, AjudaTopico, PedidoDashboard, VideoEquipaTV
