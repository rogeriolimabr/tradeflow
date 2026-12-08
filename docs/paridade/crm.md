# Paridade: app CRM (appId 6ac63d8200425193a00e0f9b)

Inventário T9c, 2026-12-08, só leitura no Base44. Janela de uso: 90 dias, ou seja, alterações desde 2026-09-08.
O app é o "Olive" (funções e módulos partilhados com prefixo/sufixo Olive): CRM + vendas + pedidos + entregas + stock + equipa.

## Totais encontrados
- Entidades: 45 (base44/entities, com User); medidas as 44 próprias (todas as da tabela, mais as 13 vazias)
- Páginas: cerca de 46 (src/pages), das quais 8 de autenticação/utilitário (Login, Register, ResetPassword, ForgotPassword, Mfa, OAuthConsent, Arranque, Demonstracao)
- Funções: cerca de 65 (base44/functions, sufixo Olive)
- Módulos partilhados: cerca de 54 (base44/shared, prefixo olive)
- Workflows agendados: 2 (VerificarRupturaStock, SincronizacaoOutbox)
- Agentes: 1 (assistente_tradeflow); conectores: 1 (supabase)

## Leitura do resultado
- Entidades com registos nos últimos 90 dias: 31; vazias: 13 (PosicaoMotorista, Faturacao, AprovacaoProspeccao, ChecklistEntrega, Ocorrencia, ProgramaIncentivo, ConquistaCampo, PagamentoDistribuidor, Veiculo, MaterialDivulgacao, PlanoAcaoIA, SolicitacaoAtualizacao, ClassificacaoVisita). Não migrar as vazias.
- Atividade recente concentra-se em Pedido (hoje), CadastroEquipa (hoje), LogAuditoria (hoje), PerfilOlive, OperacaoControlo e MovimentoEstoque (12-02), Venda (12-01).
- Nomes que coincidem com o app TradeFlow: Cliente, Produto, Pedido, ItemPedido, Entrega, Rota, Visita, Venda, Campanha, CondicaoPagamento, InteracaoCRM, OportunidadeCRM. Quem pegar nas tarefas unifica com o recurso novo indicado, sem duplicar clientes nem produtos.
- Regras de negócio do app vivem em base44/shared/olive*.ts (ler primeiro as regras puras: oliveVendaFinanceira, oliveStockOperacional, oliveAbertura, oliveCadastroEquipa, oliveProjecao, oliveMatrizPermissoes).

## Entidades (mais recente primeiro)

| Entidade | Último registo alterado | Usada nos últimos 90 dias | No TradeFlow novo | Recurso novo | Página Base44 |
|---|---|---|---|---|---|
| Pedido | 2026-12-07 | sim | parcial | quero/pedidos | Pedidos.jsx |
| CadastroEquipa | 2026-12-07 | sim | parcial | organizacao/colaboradores | Equipa.jsx, FichaCadastral.jsx |
| LogAuditoria | 2026-12-07 | sim | não | — | — |
| MovimentoEstoque | 2026-12-02 | sim | parcial | kubuka/movimentos | Estoque.jsx |
| OperacaoControlo | 2026-12-02 | sim | não | — | — |
| PerfilOlive | 2026-12-02 | sim | parcial | acesso/usuarios | Configuracoes.jsx, Seguranca.jsx |
| Venda | 2026-12-01 | sim | parcial | campo/vendas | Vendas.jsx, PainelVendedor.jsx |
| AlertaOlive | 2026-11-27 | sim | não | — | Alertas.jsx |
| EventoVenda | 2026-11-27 | sim | não | — | Vendas.jsx |
| Pagamento | 2026-11-26 | sim | não | — | Financeiro.jsx |
| Reembolso | 2026-11-26 | sim | não | — | Financeiro.jsx |
| ItemPedido | 2026-11-26 | sim | parcial | quero/pedido-itens | Pedidos.jsx |
| ContaContratante | 2026-11-26 | sim | não | — | Portal.jsx, PainelCliente.jsx |
| Entrega | 2026-11-18 | sim | parcial | kubuka/entregas | Entrega.jsx, Entregas.jsx |
| Cliente | 2026-11-17 | sim | sim | crm/clientes | Clientes.jsx |
| Rota | 2026-11-16 | sim | parcial | campo/roteiros | Rotas.jsx |
| Visita | 2026-11-16 | sim | sim | campo/visitas | Atendimento.jsx |
| FichaFuncao | 2026-11-15 | sim | não | — | FichasFuncao.jsx |
| UsoAssistente | 2026-11-09 | sim | não | — | AssistenteVoz.jsx |
| RetornoMercadoria | 2026-11-08 | sim | não | — | Entrega.jsx |
| Produto | 2026-11-08 | sim | sim | catalogo/produtos | Catalogo.jsx |
| OportunidadeCRM | 2026-11-04 | sim | sim | crm/oportunidades | CRM.jsx |
| LevantamentoCliente | 2026-11-03 | sim | parcial | campo/levantamentos | ProspeccaoSaloes.jsx, TarefasProspeccao.jsx |
| Publicacao | 2026-10-30 | sim | não | — | Marketing.jsx |
| Campanha | 2026-10-29 | sim | não | — | Marketing.jsx |
| Influencer | 2026-10-29 | sim | não | — | Marketing.jsx |
| MetaComercial | 2026-10-17 | sim | parcial | organizacao/metas-mensais | Crescimento.jsx |
| Despesa | 2026-10-13 | sim | não | — | Financeiro.jsx |
| StockObservado | 2026-10-12 | sim | não | — | Estoque.jsx |
| InteracaoCRM | 2026-10-12 | sim | sim | crm/interacoes | CRM.jsx |
| CondicaoPagamento | 2026-10-12 | sim | sim | crm/condicoes | Pedidos.jsx |
| Outras 13 entidades | vazias | não | não | — | — |

## Funções de negócio (por área)
Vendas/pedidos: registrarVendaOlive, confirmarVendaOlive, cancelarVendaOlive, cancelarVendasLoteOlive, anularOlive, reconciliarAnulacoesOlive, pedidoOlive, reembolsoOlive, pagamentoOlive, condicaoPagamentoOlive.
Stock: movimentarEstoqueOlive, entradaEstoqueOlive, aberturaEstoqueOlive, prepararReposicaoOlive, verificarRupturaOlive.
Entregas: entregaOlive, checklistEntregaOlive, rotaOlive, registrarPosicaoMotorista. Equipa e acesso: fichaCadastralOlive, matrizPermissoesOlive, validacaoAcessoOlive, adminOlive, contaOperacaoOlive.
CRM e prospeção: crmOlive, clienteOlive, classificarVisitaOlive, visitaOlive, prospeccaoSaloesOlive, aprovarProspeccaoOlive, importarSalaoOlive. Outras: marketingOlive, metasOlive, despesaOlive, relatoriosOlive, indicadoresOlive, assistenteOlive/falarAssistente, portalOlive, outboxSyncOlive.
Workflows: VerificarRupturaStock (alerta de ruptura), SincronizacaoOutbox (sincronização de eventos do app antigo; a confirmar com o dono se se migra, por isso sem tarefa).
Nota: Supabase (conector) e gateway transacional/HTTPS (oliveGateway*, oliveAberturaHttps, oliveTls*) são infraestrutura do app antigo; não replicar.
