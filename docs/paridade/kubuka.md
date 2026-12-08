# Paridade: app KUBUKA (appId 6aabe63f9c305dc71f9b7d5e)

Inventário T9d, 2026-12-08, só leitura no Base44. Janela de uso: 90 dias, ou seja, alterações desde 2026-09-08.
O app é a gestão de frota (veículos, motoristas, rotas, manutenção, combustível, segurança/guardião).

## Totais encontrados
- Entidades: 35 (base44/entities, com User); medidas as 34 próprias.
- Páginas: 48 (src/pages), das quais 8 de autenticação/utilitário/apresentação (Login, Register, ResetPassword, ForgotPassword, Mfa, OAuthConsent, BemVindo, Apresentacao*).
- Funções: 6 (monitorarFrota, atribuirRotaAutomatica, gerarMultaTrabalho, guardiaoKubuka, importarDados, analiseAprovacoes).
- Workflows: 1 (Guardião KubuKa — Scan Agendado: de hora a hora corre guardiaoKubuka/scan_completo, deteta duplicidades, fraudes e anomalias).

## Leitura do resultado
- Usadas nos últimos 90 dias: 23; vazias: 11 (AuditoriaSemanal, Loja, Multa, MultaTrabalho, MovimentoEstoque, Beneficio, PontoDigital, EventoSeguranca, TermoResponsabilidade, CheckVeiculo, EstatisticaUso). Não migrar as vazias.
- Atenção: o app está quase parado. O último registo de todo o app é de 2026-09-28 (LogAuditoria); a maior parte é de 2026-09-17/18 (carga inicial). "Usada" aqui quer dizer que tem dados dentro da janela, não que tenha uso diário. Confirmar com o dono se continua em uso antes de gastar muito (sobretudo as tarefas de baixa prioridade).
- Páginas ligadas a entidades por nome (Veiculos↔Veiculo etc.); não foi lido o código das páginas.
- Já existem no TradeFlow novo (módulo kubuka): entregas, entrega-itens, locais, motoristas, movimentos, viaturas. O KUBUKA do Base44 é de frota, o novo é de entregas: unir sem duplicar motoristas nem veículos.

## Entidades (mais recente primeiro)

| Entidade | Último registo alterado | Usada nos últimos 90 dias | No TradeFlow novo | Recurso novo | Página Base44 |
|---|---|---|---|---|---|
| LogAuditoria | 2026-09-28 | sim | não | — | CentralSeguranca.jsx |
| QuizResultado | 2026-09-22 | sim | não | — | Treinamento.jsx |
| Aprovacao | 2026-09-22 | sim | não | — | Aprovacoes.jsx |
| AppGerado | 2026-09-21 | sim | não | — | ConstrutorApp.jsx (não migrar) |
| Alerta | 2026-09-21 | sim | não | — | Alertas.jsx |
| Ocorrencia | 2026-09-21 | sim | parcial | campo/ocorrencias | Ocorrencias.jsx |
| TreinamentoVideo | 2026-09-18 | sim | não | — | Treinamento.jsx |
| Quiz | 2026-09-18 | sim | não | — | Treinamento.jsx |
| IssueTecnico | 2026-09-18 | sim | não | — | SistemaSaude.jsx |
| Meta | 2026-09-17 | sim | parcial | organizacao/metas-mensais | Dashboard.jsx, Estatisticas.jsx |
| Configuracao | 2026-09-17 | sim | não | — | Configuracoes.jsx |
| Telemetria | 2026-09-17 | sim | não | — | Monitoramento.jsx |
| Rota | 2026-09-17 | sim | parcial | kubuka/entregas | Rotas.jsx |
| Rastreador | 2026-09-17 | sim | não | — | Rastreadores.jsx |
| Veiculo | 2026-09-17 | sim | parcial | kubuka/viaturas | Veiculos.jsx, VeiculoDetalhe.jsx |
| Documento | 2026-09-17 | sim | não | — | Documentos.jsx |
| AluguelFrota | 2026-09-17 | sim | não | — | Financeiro.jsx |
| Fatura | 2026-09-17 | sim | não | — | Financeiro.jsx |
| Manutencao | 2026-09-17 | sim | não | — | Manutencao.jsx |
| Peca | 2026-09-17 | sim | não | — | Pecas.jsx |
| Abastecimento | 2026-09-17 | sim | não | — | Abastecimentos.jsx |
| CheckInOut | 2026-09-17 | sim | parcial | campo/ponto | CheckIn.jsx, Ponto.jsx |
| Motorista | 2026-09-17 | sim | parcial | kubuka/motoristas | Motoristas.jsx, MotoristaDetalhe.jsx, Motorista.jsx |
| Outras 11 entidades | vazias | não | não | — | — |

## Funções e workflow
- monitorarFrota (telemetria/rastreadores), atribuirRotaAutomatica (rotas), guardiaoKubuka (duplicidades, fraudes, anomalias; corre de hora a hora), analiseAprovacoes (aprovações), gerarMultaTrabalho (só ligada a MultaTrabalho, vazia: não migrar), importarDados (carga inicial: não migrar).
- O agendador do Guardião é decisão do dono (ver T39).
