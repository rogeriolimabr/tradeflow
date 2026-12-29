import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { roteiros } from './recursos/roteiros.js';
import { roteirosDiarios } from './recursos/roteiros-diarios.ts';
import { visitas } from './recursos/visitas.js';
import { levantamentos } from './recursos/levantamentos.js';
import { fotosVisita } from './recursos/fotos.js';
import { ponto } from './recursos/ponto.js';
import { vendas } from './recursos/vendas.ts';
import { vencimentos } from './recursos/vencimentos.ts';
import { reabastecimentos } from './recursos/reabastecimentos.ts';
import { checksDiarios } from './recursos/checks-diarios.ts';
import { checkItens } from './recursos/check-itens.ts';
import { ocorrencias } from './recursos/ocorrencias.js';
import { slaConfig } from './recursos/sla-config.ts';
import { falhasStock } from './recursos/falhas-stock.ts';
import { visVisitas } from './recursos/vis-visitas.ts';
import { visConfigEmpresa } from './recursos/vis-config-empresa.ts';
import { visMembros } from './recursos/vis-membros.ts';
import { visOrdens } from './recursos/vis-ordens.ts';
import { visLevantamentos } from './recursos/vis-levantamentos.ts';
import { visAplicacoes } from './recursos/vis-aplicacoes.ts';
import { visMateriais } from './recursos/vis-materiais.ts';
import { alocacoesAcao } from './recursos/alocacoes-acao.ts';
import { escalasAcao } from './recursos/escalas-acao.ts';
import { folgasEmpresa } from './recursos/folgas-empresa.ts';
import { pontosAcao, acaoPontos } from './recursos/pontos-acao.ts';
import { sortidoRede } from './recursos/sortido-rede.ts';
import { linksAcao } from './recursos/links-acao.ts';
import { autorizacoesCheckin } from './recursos/autorizacoes-checkin.ts';
import { movimentosCupao } from './recursos/movimentos-cupao.ts';
import { pedidosCorrecaoCupao } from './recursos/pedidos-correcao-cupao.ts';
import { errosCupaoDetectado } from './recursos/erros-cupao-detectado.ts';
import { pendenciasCupao } from './recursos/pendencias-cupao.ts';
import { mecanicasVoucher } from './recursos/mecanicas-voucher.ts';
import { faturasTroca } from './recursos/faturas-troca.ts';
import { participantesVoucher } from './recursos/participantes-voucher.ts';
import { registosDiarios } from './recursos/registos-diarios.ts';
import { observacoesCampo } from './recursos/observacoes-campo.ts';
import { tarefasDiariasCampo } from './recursos/tarefas-diarias-campo.ts';
import { solicitacoesMaterial } from './recursos/solicitacoes-material.ts';
import { presencasAcao } from './recursos/presencas-acao.ts';
import { logAcessosLink } from './recursos/log-acessos-link.ts';
import { avisosAtencao } from './recursos/avisos-atencao.ts';
import { atribuicoesConfirmar } from './recursos/atribuicoes-confirmar.ts';
import { pesquisasRepositor } from './recursos/pesquisas-repositor.ts';
import { presencas } from './recursos/presencas.ts';
import { produtosConcorrentes } from './recursos/produtos-concorrentes.ts';
import { precosConcorrenteLoja } from './recursos/precos-concorrente-loja.ts';
import { acoes } from './recursos/acoes.ts';
import { despesasAcao } from './recursos/despesas-acao.ts';
import { equipaAcao } from './recursos/equipa-acao.ts';
import { missoesDiarias } from './recursos/missoes-diarias.ts';
import { incidentesOperacionais } from './recursos/incidentes-operacionais.ts';
import { pedidosConfirmacao } from './recursos/pedidos-confirmacao.ts';
import { materiaisAcao } from './recursos/materiais-acao.ts';
import { provasCampo } from './recursos/provas-campo.ts';
import { execucoesRoteiroCampo } from './recursos/execucoes-roteiro-campo.ts';
import { contagensStockCampo } from './recursos/contagens-stock-campo.ts';
import { estoqueLojaItens } from './recursos/estoque-loja-itens.ts';
import { visitasLoja } from './recursos/visitas-loja.ts';
import { precosLojaCampo } from './recursos/precos-loja-campo.ts';
import { pedidosReposicaoLoja } from './recursos/pedidos-reposicao-loja.ts';
import { pesquisasSemanaisCampo } from './recursos/pesquisas-semanais-campo.ts';
import { perguntasPesquisaSemanal } from './recursos/perguntas-pesquisa-semanal.ts';
import { respostasPesquisaSemanal } from './recursos/respostas-pesquisa-semanal.ts';
import { planosAcaoPesquisa } from './recursos/planos-acao-pesquisa.ts';
import { bancoPerguntasPesquisa } from './recursos/banco-perguntas-pesquisa.ts';
import { pesquisasConsumidor } from './recursos/pesquisas-consumidor.ts';
import { selosConquistaCampo } from './recursos/selos-conquista-campo.ts';
import { eventosPerformanceCampo } from './recursos/eventos-performance-campo.ts';
import { reconhecimentosPeer } from './recursos/reconhecimentos-peer.ts';
import { destaquesDiariosCampo } from './recursos/destaques-diarios-campo.ts';
import { perguntasQuizCampo } from './recursos/perguntas-quiz-campo.ts';
import { tentativasQuizCampo } from './recursos/tentativas-quiz-campo.ts';
import { perguntasQuizCowbell } from './recursos/perguntas-quiz-cowbell.ts';
import { tentativasQuizCowbell } from './recursos/tentativas-quiz-cowbell.ts';
import { perguntasQuizCafeAngola } from './recursos/perguntas-quiz-cafe-angola.ts';
import { tentativasQuizCafeAngola } from './recursos/tentativas-quiz-cafe-angola.ts';
import { linksGestaoEmpresa } from './recursos/links-gestao-empresa.ts';
import { pessoasGestao } from './recursos/pessoas-gestao.ts';
import { pedidosAcessoCampo } from './recursos/pedidos-acesso-campo.ts';
import { contasSemPerfilCampo } from './recursos/contas-sem-perfil-campo.ts';
import { avisosCampo } from './recursos/avisos-campo.ts';
import { exposicoesGuiaCampo } from './recursos/exposicoes-guia-campo.ts';
import { errosSistemaCampo } from './recursos/erros-sistema-campo.ts';
import { guiasSemanaCampo } from './recursos/guias-semana-campo.ts';
import { guiasSlideCampo } from './recursos/guias-slide-campo.ts';
import { mensagensSupervisorCampo } from './recursos/mensagens-supervisor-campo.ts';
import { indicacoesTreinamentoCampo } from './recursos/indicacoes-treinamento-campo.ts';
import { configuracaoNavegacaoCampo } from './recursos/configuracao-navegacao-campo.ts';
import { configuracaoSistemaCampo } from './recursos/configuracao-sistema-campo.ts';
import { regrasPontuacaoCampo } from './recursos/regras-pontuacao-campo.ts';
import { presencasSupervisorCampo } from './recursos/presencas-supervisor-campo.ts';
import { logConfiguracaoCampo } from './recursos/log-configuracao-campo.ts';
import { itensRoteiroAcao } from './recursos/itens-roteiro-acao.ts';
import { playbooksExecucaoCampo } from './recursos/playbooks-execucao-campo.ts';
import { fotosAcao } from './recursos/fotos-acao.ts';
import { canaisTv } from './recursos/canais-tv.ts';
import { conteudosTv } from './recursos/conteudos-tv.ts';
import { anunciosTv } from './recursos/anuncios-tv.ts';
import { curtidasTv } from './recursos/curtidas-tv.ts';
import { sessoesTv } from './recursos/sessoes-tv.ts';
import { VER_EQUIPA } from './opcoes.js';
import { CAPACIDADE } from './regras.js';

const PROPRIO = ['ler', 'criar', 'editar'];

/**
 * TradeFlow Campo (offline-first): roteiros, visitas com GPS, levantamento de produtos, fotos e ponto.
 * Promotor vê e grava só o que é seu; supervisor, gestor e cliente veem a equipa (capacidade "campo").
 */
export const campo = definirModulo({
  nome: 'campo',
  rotulo: 'Campo',
  icone: 'mapa',
  descricao: 'Visitas, roteiros, ponto e trabalho no terreno.',
  cor: 'verde',
  recursos: [roteiros, roteirosDiarios, visitas, levantamentos, fotosVisita, ocorrencias, ponto, vendas, vencimentos, reabastecimentos, checksDiarios, checkItens, slaConfig, atribuicoesConfirmar, pesquisasRepositor, presencas, produtosConcorrentes, precosConcorrenteLoja, acoes, despesasAcao, equipaAcao, materiaisAcao, falhasStock, avisosAtencao, missoesDiarias, incidentesOperacionais, pedidosConfirmacao, visVisitas, visConfigEmpresa, visMembros, visOrdens, visLevantamentos, visAplicacoes, visMateriais, alocacoesAcao, escalasAcao, linksAcao, logAcessosLink, autorizacoesCheckin, presencasAcao, movimentosCupao, pedidosCorrecaoCupao, errosCupaoDetectado, pendenciasCupao, mecanicasVoucher, faturasTroca, participantesVoucher, registosDiarios, observacoesCampo, tarefasDiariasCampo, solicitacoesMaterial, provasCampo, execucoesRoteiroCampo, contagensStockCampo, estoqueLojaItens, visitasLoja, precosLojaCampo, pedidosReposicaoLoja, pesquisasSemanaisCampo, perguntasPesquisaSemanal, respostasPesquisaSemanal, planosAcaoPesquisa, bancoPerguntasPesquisa, pesquisasConsumidor, selosConquistaCampo, eventosPerformanceCampo, reconhecimentosPeer, destaquesDiariosCampo, perguntasQuizCampo, tentativasQuizCampo, perguntasQuizCowbell, tentativasQuizCowbell, perguntasQuizCafeAngola, tentativasQuizCafeAngola, canaisTv, conteudosTv, anunciosTv, curtidasTv, sessoesTv, pedidosAcessoCampo, contasSemPerfilCampo, avisosCampo, exposicoesGuiaCampo, errosSistemaCampo, guiasSemanaCampo, guiasSlideCampo, mensagensSupervisorCampo, indicacoesTreinamentoCampo, configuracaoNavegacaoCampo, configuracaoSistemaCampo, logConfiguracaoCampo, playbooksExecucaoCampo, itensRoteiroAcao, fotosAcao, folgasEmpresa, pontosAcao, acaoPontos, sortidoRede, linksGestaoEmpresa, pessoasGestao, regrasPontuacaoCampo, presencasSupervisorCampo],
  permissoes: {
    gestor: { presencas_supervisor_campo: ['ler', 'criar', 'editar', 'arquivar'], regras_pontuacao_campo: ACOES_CRUD, links_gestao_empresa: ['ler', 'criar', 'editar', 'arquivar'], pessoas_gestao: ACOES_CRUD, roteiros: ACOES_CRUD, roteiros_diarios: ACOES_CRUD, visitas: ACOES_CRUD, levantamentos: ACOES_CRUD, fotos_visita: ACOES_CRUD, ponto: ACOES_CRUD, ocorrencias: ACOES_CRUD, vendas: ACOES_CRUD, vencimentos: ACOES_CRUD, reabastecimentos: ACOES_CRUD, checks_diarios: ACOES_CRUD, check_itens: ACOES_CRUD, sla_config: ACOES_CRUD, atribuicoes_confirmar: ['ler', 'editar'], pesquisas_repositor: ACOES_CRUD, presencas: ACOES_CRUD, produtos_concorrentes: ACOES_CRUD, precos_concorrente_loja: ACOES_CRUD, acoes_campo: ACOES_CRUD, despesas_acao: ACOES_CRUD, equipa_acao: ACOES_CRUD, alocacoes_acao: ACOES_CRUD, escalas_acao: ACOES_CRUD, folgas_empresa: ACOES_CRUD, pontos_acao: ACOES_CRUD, acao_pontos: ACOES_CRUD, links_acao: ACOES_CRUD, log_acessos_link: ACOES_CRUD, autorizacoes_checkin: ACOES_CRUD, movimentos_cupao: ['ler', 'criar'], pedidos_correcao_cupao: ACOES_CRUD, erros_cupao_detectado: ['ler', 'criar', 'editar'], pendencias_cupao: ['ler', 'criar', 'editar'], mecanicas_voucher: ACOES_CRUD, faturas_troca: ACOES_CRUD, participantes_voucher: ACOES_CRUD, registos_diarios: ['ler', 'criar', 'editar'], observacoes_campo: ['ler', 'criar'], tarefas_diarias_campo: ACOES_CRUD, provas_campo: ACOES_CRUD, execucoes_roteiro_campo: ['ler', 'criar', 'editar'], contagens_stock_campo: ['ler', 'criar', 'editar'], estoque_loja_itens: ['ler', 'criar', 'editar'], visitas_loja: ['ler', 'criar', 'editar'], precos_loja_campo: ACOES_CRUD, pedidos_reposicao_loja: ACOES_CRUD, pesquisas_semanais_campo: ACOES_CRUD, respostas_pesquisa_semanal: ['ler'], planos_acao_pesquisa: ACOES_CRUD, banco_perguntas_pesquisa: ACOES_CRUD, pesquisas_consumidor: ['ler'], selos_conquista_campo: ACOES_CRUD, eventos_performance_campo: ['ler', 'criar'], reconhecimentos_peer: ['ler', 'criar'], destaques_diarios_campo: ['ler', 'criar', 'editar'], perguntas_pesquisa_semanal: ACOES_CRUD, perguntas_quiz_campo: ACOES_CRUD, tentativas_quiz_campo: ['ler', 'criar'], perguntas_quiz_cowbell: ACOES_CRUD, perguntas_quiz_cafe_angola: ACOES_CRUD, tentativas_quiz_cafe_angola: ['ler', 'criar'], canais_tv: ACOES_CRUD, conteudos_tv: ACOES_CRUD, anuncios_tv: ACOES_CRUD, curtidas_tv: ['ler', 'criar', 'arquivar'], sessoes_tv: ['ler', 'criar', 'editar'], tentativas_quiz_cowbell: ['ler', 'criar'], pedidos_acesso_campo: ['ler', 'criar', 'editar'], contas_sem_perfil_campo: ACOES_CRUD, avisos_campo: ACOES_CRUD, exposicoes_guia_campo: ['ler', 'criar'], erros_sistema_campo: ['ler', 'criar', 'editar'], guias_semana_campo: ACOES_CRUD, guias_slide_campo: ACOES_CRUD, mensagens_supervisor_campo: ['ler', 'criar', 'editar'], indicacoes_treinamento_campo: ACOES_CRUD, configuracao_navegacao_campo: ACOES_CRUD, configuracao_sistema_campo: ACOES_CRUD, log_configuracao_campo: ['ler', 'criar'], playbooks_execucao_campo: ACOES_CRUD, itens_roteiro_acao: ACOES_CRUD, fotos_acao: ACOES_CRUD, solicitacoes_material: ACOES_CRUD, presencas_acao: ACOES_CRUD, materiais_acao: ACOES_CRUD, falhas_stock: ACOES_CRUD, avisos_atencao: ACOES_CRUD, missoes_diarias: ACOES_CRUD, incidentes_operacionais: ACOES_CRUD, pedidos_confirmacao: ACOES_CRUD, vis_visitas: ACOES_CRUD, vis_config_empresa: ACOES_CRUD, vis_membros: ACOES_CRUD, vis_ordens: ACOES_CRUD, vis_levantamentos: ACOES_CRUD, vis_aplicacoes: ACOES_CRUD, vis_materiais: ACOES_CRUD, [CAPACIDADE]: [VER_EQUIPA], arquivos: ['criar'] },
    supervisor: { presencas_supervisor_campo: ['ler', 'criar', 'editar'], roteiros: SO_LEITURA, roteiros_diarios: SO_LEITURA, visitas: ACOES_CRUD, levantamentos: ACOES_CRUD, fotos_visita: ACOES_CRUD, ponto: ACOES_CRUD, ocorrencias: ACOES_CRUD, vendas: ACOES_CRUD, vencimentos: ACOES_CRUD, reabastecimentos: ACOES_CRUD, checks_diarios: ACOES_CRUD, check_itens: ACOES_CRUD, atribuicoes_confirmar: ['ler', 'editar'], pesquisas_repositor: ['ler', 'criar'], presencas: ACOES_CRUD, produtos_concorrentes: ['ler', 'criar'], precos_concorrente_loja: PROPRIO, acoes_campo: PROPRIO, despesas_acao: PROPRIO, equipa_acao: PROPRIO, alocacoes_acao: PROPRIO, escalas_acao: SO_LEITURA, folgas_empresa: SO_LEITURA, pontos_acao: SO_LEITURA, acao_pontos: SO_LEITURA, autorizacoes_checkin: ['ler', 'editar'], movimentos_cupao: ['ler', 'criar'], pedidos_correcao_cupao: ['ler', 'editar'], erros_cupao_detectado: ['ler', 'editar'], pendencias_cupao: ['ler', 'criar', 'editar'], mecanicas_voucher: SO_LEITURA, faturas_troca: ['ler', 'editar'], participantes_voucher: ['ler', 'editar'], registos_diarios: ['ler', 'criar', 'editar'], observacoes_campo: ['ler', 'criar'], tarefas_diarias_campo: PROPRIO, provas_campo: ACOES_CRUD, execucoes_roteiro_campo: ['ler', 'criar', 'editar'], contagens_stock_campo: PROPRIO, estoque_loja_itens: PROPRIO, visitas_loja: PROPRIO, precos_loja_campo: PROPRIO, pedidos_reposicao_loja: PROPRIO, pesquisas_semanais_campo: SO_LEITURA, respostas_pesquisa_semanal: ['ler', 'criar'], banco_perguntas_pesquisa: SO_LEITURA, pesquisas_consumidor: ['ler', 'criar'], selos_conquista_campo: ['ler', 'criar', 'editar'], eventos_performance_campo: ['ler', 'criar'], reconhecimentos_peer: ['ler', 'criar'], destaques_diarios_campo: ['ler', 'criar', 'editar'], perguntas_pesquisa_semanal: SO_LEITURA, tentativas_quiz_campo: ['ler', 'criar'], canais_tv: ['ler'], conteudos_tv: PROPRIO, curtidas_tv: ['ler', 'criar', 'arquivar'], sessoes_tv: ['ler', 'criar', 'editar'], tentativas_quiz_cowbell: ['ler', 'criar'], tentativas_quiz_cafe_angola: ['ler', 'criar'], pedidos_acesso_campo: ['ler', 'criar'], avisos_campo: ACOES_CRUD, exposicoes_guia_campo: ['ler', 'criar'], erros_sistema_campo: ['criar'], guias_semana_campo: SO_LEITURA, guias_slide_campo: SO_LEITURA, mensagens_supervisor_campo: ['ler', 'criar', 'editar'], indicacoes_treinamento_campo: ['ler', 'criar', 'editar'], configuracao_navegacao_campo: SO_LEITURA, playbooks_execucao_campo: SO_LEITURA, itens_roteiro_acao: SO_LEITURA, fotos_acao: ['ler', 'criar', 'editar'], solicitacoes_material: PROPRIO, presencas_acao: ['ler', 'criar', 'editar'], materiais_acao: PROPRIO, falhas_stock: ['ler', 'criar', 'editar'], avisos_atencao: SO_LEITURA, missoes_diarias: ACOES_CRUD, pedidos_confirmacao: ['ler', 'criar', 'editar'], vis_visitas: ACOES_CRUD, vis_config_empresa: SO_LEITURA, vis_membros: SO_LEITURA, vis_ordens: ACOES_CRUD, vis_levantamentos: ACOES_CRUD, vis_aplicacoes: ACOES_CRUD, vis_materiais: SO_LEITURA, [CAPACIDADE]: [VER_EQUIPA], arquivos: ['criar'] },
    promotor: { roteiros: SO_LEITURA, roteiros_diarios: SO_LEITURA, visitas: PROPRIO, levantamentos: PROPRIO, fotos_visita: ['ler', 'criar'], ponto: PROPRIO, ocorrencias: PROPRIO, vendas: PROPRIO, vencimentos: PROPRIO, reabastecimentos: [...PROPRIO, 'arquivar'], checks_diarios: PROPRIO, check_itens: PROPRIO, atribuicoes_confirmar: ['ler'], pesquisas_repositor: ['ler', 'criar'], presencas: PROPRIO, produtos_concorrentes: ['ler', 'criar'], precos_concorrente_loja: PROPRIO, acoes_campo: SO_LEITURA, despesas_acao: SO_LEITURA, equipa_acao: SO_LEITURA, alocacoes_acao: SO_LEITURA, escalas_acao: SO_LEITURA, folgas_empresa: SO_LEITURA, pontos_acao: SO_LEITURA, acao_pontos: SO_LEITURA, autorizacoes_checkin: ['ler', 'criar'], movimentos_cupao: ['ler', 'criar'], pedidos_correcao_cupao: ['ler', 'criar'], pendencias_cupao: ['ler', 'criar'], mecanicas_voucher: SO_LEITURA, faturas_troca: ['ler', 'criar'], participantes_voucher: ['ler', 'criar'], registos_diarios: ['ler', 'criar', 'editar'], tarefas_diarias_campo: PROPRIO, provas_campo: PROPRIO, execucoes_roteiro_campo: PROPRIO, contagens_stock_campo: PROPRIO, estoque_loja_itens: PROPRIO, visitas_loja: PROPRIO, precos_loja_campo: PROPRIO, pedidos_reposicao_loja: ['ler', 'criar', 'editar', 'arquivar'], pesquisas_semanais_campo: SO_LEITURA, respostas_pesquisa_semanal: ['ler', 'criar'], banco_perguntas_pesquisa: SO_LEITURA, pesquisas_consumidor: ['ler', 'criar'], selos_conquista_campo: SO_LEITURA, eventos_performance_campo: ['ler'], reconhecimentos_peer: ['ler', 'criar'], destaques_diarios_campo: ['ler'], perguntas_pesquisa_semanal: SO_LEITURA, tentativas_quiz_campo: ['ler', 'criar'], conteudos_tv: ['criar'], curtidas_tv: ['ler', 'criar', 'arquivar'], sessoes_tv: ['ler', 'criar', 'editar'], tentativas_quiz_cowbell: ['ler', 'criar'], tentativas_quiz_cafe_angola: ['ler', 'criar'], pedidos_acesso_campo: ['ler', 'criar'], avisos_campo: SO_LEITURA, exposicoes_guia_campo: ['ler', 'criar'], erros_sistema_campo: ['criar'], guias_semana_campo: SO_LEITURA, guias_slide_campo: SO_LEITURA, mensagens_supervisor_campo: ['ler', 'criar', 'editar'], indicacoes_treinamento_campo: ['ler', 'editar'], configuracao_navegacao_campo: SO_LEITURA, playbooks_execucao_campo: SO_LEITURA, itens_roteiro_acao: SO_LEITURA, fotos_acao: ['criar'], solicitacoes_material: ['ler', 'criar', 'editar'], presencas_acao: ['ler', 'criar', 'editar'], materiais_acao: SO_LEITURA, falhas_stock: ['criar'], avisos_atencao: SO_LEITURA, missoes_diarias: ['ler', 'editar'], pedidos_confirmacao: ['ler', 'criar'], vis_visitas: PROPRIO, vis_config_empresa: SO_LEITURA, vis_ordens: ['ler', 'editar'], vis_levantamentos: PROPRIO, vis_aplicacoes: PROPRIO, vis_materiais: SO_LEITURA, arquivos: ['criar'] },
    cliente: { roteiros: SO_LEITURA, roteiros_diarios: SO_LEITURA, visitas: SO_LEITURA, levantamentos: SO_LEITURA, fotos_visita: SO_LEITURA, ponto: SO_LEITURA, ocorrencias: SO_LEITURA, vendas: SO_LEITURA, vencimentos: SO_LEITURA, reabastecimentos: SO_LEITURA, checks_diarios: SO_LEITURA, check_itens: SO_LEITURA, pesquisas_repositor: SO_LEITURA, presencas: SO_LEITURA, produtos_concorrentes: SO_LEITURA, precos_concorrente_loja: SO_LEITURA, acoes_campo: SO_LEITURA, despesas_acao: SO_LEITURA, equipa_acao: SO_LEITURA, alocacoes_acao: SO_LEITURA, escalas_acao: SO_LEITURA, folgas_empresa: SO_LEITURA, pontos_acao: SO_LEITURA, acao_pontos: SO_LEITURA, presencas_acao: SO_LEITURA, materiais_acao: SO_LEITURA, missoes_diarias: SO_LEITURA, pedidos_confirmacao: SO_LEITURA, [CAPACIDADE]: [VER_EQUIPA] },
  },
});
