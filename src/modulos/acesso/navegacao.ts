// Navegação por perfil, decidida só pelas permissões que já existem (nunca pelo nome do papel).
//   campo    → quem regista o próprio trabalho (cria visitas e não vê a equipa): tarefas e registos;
//   equipa   → quem acompanha a equipa (capacidade campo/ver_equipa): pendências, equipa, decisões;
//   consulta → restantes (ex.: administrador sem empresa escolhida): cadastros e qualidade dos dados.
// Devolve nomes de ícones (texto); a interface traduz para o desenho.
import { CAPACIDADE } from '../campo/regras.js';
import { CAPACIDADE_GERIR_FUNCOES } from '../../nucleo/rbac.ts';
import { VER_EQUIPA } from '../campo/opcoes.js';

export type Perfil = 'campo' | 'equipa' | 'consulta';

/** O mínimo do usuário de que a navegação precisa. */
export interface UsuarioNavegacao {
  empresa_id?: string | null;
}

export type Pode<U extends UsuarioNavegacao> = (usuario: U, acao: string, chave: string) => boolean;

export interface ItemNavegacao {
  href: string;
  rotulo: string;
  icone: string;
  total?: number;
}

export interface GrupoNavegacao {
  rotulo: string | null;
  itens: ItemNavegacao[];
}

export interface Navegacao {
  perfil: Perfil;
  inicio: string;
  atalhos: ItemNavegacao[];
  grupos: GrupoNavegacao[];
}

export interface OpcoesNavegacao<U extends UsuarioNavegacao> {
  pode: Pode<U>;
  menu?: ReadonlyArray<{ rotulo: string; recursos: readonly string[] }>;
  recursos?: Readonly<Record<string, { rotulo?: string; icone?: string } | undefined>>;
  empresaAtiva?: string;
}

export function perfilDeNavegacao<U extends UsuarioNavegacao>(usuario: U | null, pode: Pode<U>, { empresaAtiva = '' }: { empresaAtiva?: string } = {}): Perfil {
  if (!usuario) return 'consulta';
  const comEmpresa = Boolean(usuario.empresa_id || empresaAtiva);
  if (comEmpresa && pode(usuario, 'ler', 'visitas') && pode(usuario, VER_EQUIPA, CAPACIDADE)) return 'equipa';
  if (usuario.empresa_id && pode(usuario, 'criar', 'visitas')) return 'campo';
  return 'consulta';
}

const temItem = (x: ItemNavegacao | false | null | undefined): x is ItemNavegacao => Boolean(x);

export function navegacaoDoPerfil<U extends UsuarioNavegacao>(usuario: U | null, { pode, menu = [], recursos = {}, empresaAtiva = '' }: OpcoesNavegacao<U>): Navegacao {
  if (!usuario) return { perfil: 'consulta', inicio: '/', atalhos: [], grupos: [] };
  const perfil = perfilDeNavegacao(usuario, pode, { empresaAtiva });
  const ler = (r: string) => pode(usuario, 'ler', r);
  const item = (href: string, rotulo: string, icone: string): ItemNavegacao => ({ href, rotulo, icone });
  const recurso = (r: string, rotulo?: string): ItemNavegacao | false => ler(r) && item(`/r/${r}`, rotulo ?? recursos[r]?.rotulo ?? r, recursos[r]?.icone ?? 'caixa');
  const limpo = (lista: ReadonlyArray<ItemNavegacao | false | null | undefined>): ItemNavegacao[] => lista.filter(temItem);
  const veEquipaDaEmpresa = pode(usuario, 'ler', 'visitas') && pode(usuario, VER_EQUIPA, CAPACIDADE);

  const inicio = perfil === 'campo' ? '/campo' : '/';
  const porPerfil: Record<Perfil, ItemNavegacao[]> = {
    campo: limpo([item('/campo', 'Hoje', 'telemovel'), recurso('visitas', 'Visitas'), recurso('ocorrencias', 'Ocorrências'), recurso('ponto', 'Ponto')]),
    equipa: limpo([item('/', 'Início', 'inicio'), recurso('ocorrencias', 'Ocorrências'), recurso('visitas', 'Visitas'), item('/relatorios', 'Relatório', 'relatorio')]),
    consulta: limpo([item('/', 'Início', 'inicio'), recurso('empresas'), recurso('produtos'), recurso('lojas')]),
  };
  const principais = porPerfil[perfil].slice(0, 4);
  const naPrincipal = new Set(principais.map((i) => i.href));
  const sistema: GrupoNavegacao = { rotulo: 'Sistema', itens: limpo([pode(usuario, 'ler', 'auditoria') && item('/historico', 'Histórico', 'historico'), pode(usuario, 'editar', CAPACIDADE_GERIR_FUNCOES) && item('/funcoes', 'Funções e permissões', 'chave'), item('/conta', 'Minha conta', 'conta')]) };

  // Quem está no terreno vê só tarefas e os próprios registos; os cadastros de referência continuam acessíveis
  // pelas ligações dentro dos registos (as permissões não mudam).
  if (perfil === 'campo') {
    const grupos: GrupoNavegacao[] = [
      { rotulo: null, itens: principais },
      { rotulo: 'Os meus registos', itens: limpo([recurso('levantamentos'), recurso('fotos_visita'), recurso('roteiros', 'O meu roteiro')]) },
      { rotulo: 'Vendas', itens: limpo([recurso('quero_pedidos'), recurso('crm_clientes'), recurso('crm_oportunidades')]) },
      sistema,
    ];
    return { perfil, inicio, atalhos: principais, grupos: grupos.filter((g) => g.itens.length) };
  }

  const operacao = limpo([
    perfil === 'equipa' && Boolean(usuario.empresa_id) && pode(usuario, 'criar', 'visitas') && item('/campo', 'Trabalho de campo', 'telemovel'),
    veEquipaDaEmpresa && item('/relatorios', 'Relatório de execução', 'relatorio'),
    ler('kubuka_movimentos_stock') && item('/stock', 'Stock', 'armazem'),
    ler('kubuka_alertas') && item('/alertas-stock', 'Alertas de stock', 'alerta'),
    ler('kubuka_aberturas_stock') && item('/aberturas-stock', 'Aberturas de stock', 'lista'),
    ler('kubuka_stock_observado') && item('/stock-observado', 'Stock observado', 'lista'),
    ler('campanhas_gamificacao') && item('/ranking', 'Ranking das campanhas', 'lista'),
    pode(usuario, 'criar', 'votos_campanha') && item('/votacao', 'Votação dos vídeos', 'lista'),
    pode(usuario, 'criar', 'participacoes_campanha') && item('/candidatura', 'Candidatar vídeo', 'lista'),
    pode(usuario, 'editar', 'participacoes_campanha') && item('/finalistas', 'Finalistas e vencedor', 'lista'),
    ler('quero_pedidos') && ler('crm_oportunidades') && item('/painel-vendedor', 'Painel do vendedor', 'lista'),
    ler('crm_rotas') && item('/rotas', 'Rotas', 'mapa'),
    ler('kubuka_entregas') && item('/entregas', 'Entregas', 'caminhao'),
    ler('kubuka_retornos') && item('/retornos', 'Retornos de mercadoria', 'caminhao'),
    pode(usuario, 'criar', 'quero_pedidos') && item('/venda-direta', 'Venda direta', 'lista'),
    pode(usuario, 'editar', 'quero_vendas') && item('/anulacoes', 'Anulações em lote', 'lista'),
    pode(usuario, 'criar', 'quero_devolucoes_cliente') && item('/devolucao-cliente', 'Devolução de cliente', 'lista'),
    ler('quero_metas_comerciais') && item('/metas', 'Metas comerciais', 'lista'),
    ler('quero_pagamentos') && ler('quero_reembolsos') && ler('quero_despesas') && item('/financeiro', 'Financeiro', 'contrato'),
    ler('crm_campanhas') && item('/marketing', 'Marketing', 'campanha'),
    ler('crm_log_auditoria') && item('/auditoria-edicoes', 'Auditoria de edições', 'escudo'),
    ler('contas_contratantes') && item('/portal', 'Portal do cliente', 'lista'),
    ler('crm_inteligencia_concorrente') && item('/inteligencia', 'Inteligência de mercado', 'camara'),
    ler('crm_tarefas_prospeccao') && item('/prospecao', 'Prospeção', 'lista'),
    pode(usuario, 'criar', 'crm_clientes') && pode(usuario, 'editar', 'crm_clientes') && item('/importar-salao', 'Importar salão', 'lista'),
    ler('cadastros_equipa') && item('/equipa', 'Equipa', 'lista'),
    ler('posts_rede_social') && item('/rede-social', 'Rede social', 'lista'),
    ler('carteiras_cliente') && item('/carteira', 'Carteira', 'contrato'),
    ler('acoes_campo') && item('/acoes-campo', 'Ações do campo', 'lista'),
    ler('movimentos_cupao') && item('/cupoes', 'Cupões', 'lista'),
    ler('erros_cupao_detectado') && item('/erros-cupoes', 'Erros dos cupões', 'lista'),
    ler('pedidos_correcao_cupao') && item('/correcoes-cupao', 'Correções de cupões', 'lista'),
    ler('participantes_voucher') && item('/participantes-voucher', 'Participantes de voucher', 'lista'),
    ler('contagens_stock_campo') && item('/stock-campo', 'Stock do campo', 'lista'),
    ler('tarefas_diarias_campo') && item('/tarefas-campo', 'Tarefas do campo', 'lista'),
    ler('presencas_acao') && item('/presencas-campo', 'Presenças do campo', 'lista'),
    ler('destaques_diarios_campo') && item('/destaques-campo', 'Destaques do campo', 'lista'),
    ler('mensagens_supervisor_campo') && item('/mensagens-campo', 'Mensagens do campo', 'lista'),
    ler('pontos_acao') && item('/pontos-campo', 'Pontos de ação', 'lista'),
    ler('missoes_diarias') && item('/missoes-campo', 'Missões do dia', 'lista'),
    ler('incidentes_operacionais') && item('/incidentes-campo', 'Incidentes operacionais', 'lista'),
    ler('registos_diarios') && item('/diario-campo', 'Diário do campo', 'lista'),
    ler('respostas_pesquisa_semanal') && item('/pesquisa-semanal', 'Pesquisa semanal', 'lista'),
    ler('faturas_troca') && item('/faturas-troca', 'Faturas de troca', 'lista'),
    ler('falhas_stock') && item('/falhas-stock', 'Falhas de stock', 'lista'),
    ler('pedidos_confirmacao') && item('/pedidos-confirmacao-campo', 'Pedidos de confirmação', 'lista'),
    ler('sortido_rede') && item('/sortido-campo', 'Sortido da rede', 'lista'),
    ler('vencimentos') && item('/vencimentos-campo', 'Vencimentos', 'lista'),
    ler('reabastecimentos') && item('/reabastecimentos-campo', 'Reabastecimentos', 'lista'),
    ler('precos_concorrente_loja') && item('/precos-concorrente-campo', 'Preços da concorrência', 'lista'),
    ler('reconhecimentos_peer') && item('/reconhecimentos-campo', 'Reconhecimentos', 'lista'),
    ler('despesas_acao') && item('/despesas-campo', 'Despesas das ações', 'lista'),
    ler('selos_conquista_campo') && item('/selos-campo', 'Selos de conquista', 'lista'),
    ler('pesquisas_consumidor') && item('/pesquisas-consumidor-campo', 'Pesquisas do consumidor', 'lista'),
    ler('erros_sistema_campo') && item('/erros-campo', 'Erros do campo', 'lista'),
    ler('playbooks_execucao_campo') && item('/playbooks-campo', 'Playbooks do campo', 'lista'),
    ler('configuracao_sistema_campo') && item('/configuracao-campo', 'Configuração do campo', 'lista'),
    ler('folgas_empresa') && item('/folgas-campo', 'Folgas da empresa', 'lista'),
    ler('regras_pontuacao_campo') && item('/regras-pontuacao-campo', 'Regras de pontuação', 'lista'),
    ler('alocacoes_acao') && item('/alocacoes-campo', 'Alocações às ações', 'lista'),
    ler('escalas_acao') && item('/escalas-campo', 'Escalas das ações', 'lista'),
    ler('presencas_supervisor_campo') && item('/presenca-supervisao-campo', 'Presença da supervisão', 'lista'),
    ler('presencas_supervisor_campo') && item('/meu-dia-supervisor', 'O meu dia (supervisão)', 'lista'),
    pode(usuario, 'arquivar', 'presencas_supervisor_campo') && item('/painel-supervisao-campo', 'Painel da supervisão', 'lista'),
    ler('autorizacoes_checkin') && item('/autorizacoes-campo', 'Autorizações de check-in', 'lista'),
    ler('fotos_acao') && item('/fotos-campo', 'Fotos da ação', 'lista'),
    ler('provas_campo') && item('/provas-campo', 'Provas do campo', 'lista'),
    ler('observacoes_campo') && item('/observacoes-campo', 'Observações do campo', 'lista'),
    ler('pedidos_reposicao_loja') && item('/reposicoes-campo', 'Pedidos de reposição', 'lista'),
    ler('pedidos_acesso_campo') && item('/pedidos-acesso-campo', 'Pedidos de acesso', 'lista'),
    ler('eventos_performance_campo') && item('/eventos-performance-campo', 'Eventos de performance', 'lista'),
    ler('materiais_acao') && item('/materiais-acao', 'Materiais das ações', 'lista'),
    ler('solicitacoes_material') && item('/pedidos-material-campo', 'Pedidos de material', 'lista'),
    ler('vis_visitas') && item('/visitas-visibilidade', 'Visitas de visibilidade', 'lista'),
    ler('vis_ordens') && item('/ordens-visibilidade', 'Ordens de visibilidade', 'lista'),
    ler('vis_aplicacoes') && item('/aplicacoes-visibilidade', 'Aplicações de material', 'lista'),
    ler('vis_levantamentos') && item('/levantamentos-visibilidade', 'Levantamentos de visibilidade', 'lista'),
    ler('vis_membros') && item('/membros-visibilidade', 'Membros da visibilidade', 'lista'),
    ler('vendas') && item('/vendas-campo', 'Vendas diárias', 'lista'),
    ler('visitas_loja') && item('/visitas-loja-campo', 'Resumo das visitas', 'lista'),
    ler('estoque_loja_itens') && item('/itens-estoque-loja-campo', 'Itens de stock da visita', 'lista'),
    ler('links_acao') && item('/links-campo', 'Links das ações', 'lista'),
    ler('links_gestao_empresa') && item('/links-gestao-campo', 'Links de gestão', 'lista'),
    ler('pessoas_gestao') && item('/pessoas-gestao-campo', 'Pessoas da gestão', 'lista'),
    ler('banco_perguntas_pesquisa') && item('/banco-perguntas-campo', 'Banco de perguntas', 'lista'),
    ler('perguntas_quiz_campo') && item('/perguntas-quiz-campo', 'Perguntas dos quizzes', 'lista'),
    ler('log_acessos_link') && item('/acessos-link-campo', 'Acessos aos links', 'lista'),
    ler('planos_acao_pesquisa') && item('/planos-pesquisa-campo', 'Planos de ação da pesquisa', 'lista'),
    ler('tentativas_quiz_campo') && item('/tentativas-quiz-campo', 'Tentativas de quiz', 'lista'),
    ler('perguntas_quiz_cowbell') && item('/perguntas-cowbell-campo', 'Perguntas do quiz Cowbell', 'lista'),
    ler('tentativas_quiz_cowbell') && item('/tentativas-cowbell-campo', 'Tentativas do quiz Cowbell', 'lista'),
    ler('perguntas_quiz_cafe_angola') && item('/perguntas-cafe-campo', 'Perguntas do quiz Café Angola', 'lista'),
    ler('tentativas_quiz_cafe_angola') && item('/tentativas-cafe-campo', 'Tentativas do quiz Café Angola', 'lista'),
    ler('perguntas_pesquisa_semanal') && item('/perguntas-pesquisa-semanal-campo', 'Perguntas da pesquisa semanal', 'lista'),
    ler('indicacoes_treinamento_campo') && item('/indicacoes-treinamento-campo', 'Indicações de treinamento', 'lista'),
    ler('precos_loja_campo') && item('/precos-loja-campo', 'Preços por loja', 'lista'),
    ler('mecanicas_voucher') && item('/mecanicas-voucher-campo', 'Mecânicas de vouchers', 'lista'),
    ler('produtos_concorrentes') && item('/produtos-concorrentes-campo', 'Produtos da concorrência', 'lista'),
    ler('sla_config') && item('/sla-campo', 'SLA de prazos', 'lista'),
    ler('avisos_campo') && item('/avisos', 'Avisos do campo', 'lista'),
    ler('guias_slide_campo') && item('/guia', 'Guia do campo', 'lista'),
    pode(usuario, 'editar', 'pesquisas_repositor') && item('/pesquisas', 'Pesquisas do repositor', 'lista'),
    ler('eventos_performance_campo') && item('/ranking-campo', 'Ranking do campo', 'lista'),
    ler('conteudos_tv') && item('/tv', 'TV TradeFlow', 'lista'),
    ler('canais_tv') && item('/canais-tv-campo', 'Canais da TV', 'lista'),
    ler('sessoes_tv') && item('/sessoes-tv-campo', 'Sessões da TV', 'lista'),
    ler('conteudos_tv') && item('/conteudos-tv-campo', 'Conteúdos da TV (gestão)', 'lista'),
    ler('anuncios_tv') && item('/anuncios-tv-campo', 'Anúncios da TV', 'lista'),
    ler('curtidas_tv') && item('/curtidas-tv-campo', 'Curtidas da TV', 'lista'),
    ler('exposicoes_guia_campo') && item('/exposicoes-guia-campo', 'Exposições de guias', 'lista'),
    ler('pesquisas_semanais_campo') && item('/pesquisas-semanais-campo', 'Pesquisas semanais', 'lista'),
    ler('vis_config_empresa') && item('/ativacao-visibilidade', 'Ativação da visibilidade', 'lista'),
    ler('vis_materiais') && item('/catalogo-materiais-visibilidade', 'Catálogo de materiais', 'lista'),
    ler('execucoes_roteiro_campo') && item('/execucoes-roteiro-campo', 'Execuções do roteiro', 'lista'),
    ler('roteiros_diarios') && item('/roteiros-diarios-campo', 'Roteiros diários', 'lista'),
    ler('checks_diarios') && item('/checks-campo', 'Checks diários', 'lista'),
    ler('ocorrencias') && item('/ocorrencias-campo', 'Ocorrências do campo', 'lista'),
    ler('atribuicoes_confirmar') && item('/atribuicoes-campo', 'Atribuições a confirmar', 'lista'),
    ler('itens_roteiro_acao') && item('/passos-roteiro-campo', 'Passos do roteiro', 'lista'),
    ler('equipa_acao') && item('/equipa-acoes-campo', 'Equipa das ações', 'lista'),
    ler('avisos_atencao') && item('/avisos-atencao-campo', 'Avisos de atenção', 'lista'),
    ler('check_itens') && item('/itens-check-campo', 'Itens do check', 'lista'),
    ler('contas_sem_perfil_campo') && item('/contas-sem-perfil', 'Contas sem perfil', 'lista'),
    pode(usuario, 'criar', 'tentativas_quiz_campo') && item('/quiz', 'Quiz de formação', 'lista'),
    pode(usuario, 'criar', 'pedidos_panico') && item('/panico', 'Botão do Pânico', 'alerta'),
    pode(usuario, 'editar', 'campanhas_gamificacao') && item('/dossie', 'Dossiê executivo', 'relatorio'),
    item('/qualidade', 'Qualidade dos dados', 'qualidade'),
  ]);
  const grupos: GrupoNavegacao[] = [
    { rotulo: null, itens: principais },
    { rotulo: 'Operação', itens: operacao.filter((i) => !naPrincipal.has(i.href)) },
    ...menu.map((g) => ({ rotulo: g.rotulo, itens: limpo(g.recursos.map((r) => recurso(r))).filter((i) => !naPrincipal.has(i.href)) })),
    sistema,
  ];
  return { perfil, inicio, atalhos: principais, grupos: grupos.filter((g) => g.itens.length) };
}
