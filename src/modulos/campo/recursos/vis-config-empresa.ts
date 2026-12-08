import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';

const SO_SERVIDOR = ['ativado_por', 'ativado_em', 'desativado_por', 'desativado_em'];

/**
 * Ativação da Visibilidade PDV por empresa (réplica de Vis_ConfigEmpresa e visDefinirAtivacao): vem desligada; só a gestão liga;
 * quem ligou/desligou e quando vêm do servidor; uma única configuração por empresa; desligar preserva os registos.
 */
export const visConfigEmpresa = definirRecurso({
  nome: 'vis_config_empresa',
  rotulo: 'Visibilidade PDV: ativação',
  singular: 'Ativação da Visibilidade PDV',
  icone: 'visita',
  campoTitulo: 'ativo',
  ordemPadrao: '-atualizado_em',
  descricao: 'Liga ou desliga o módulo de Visibilidade PDV (merchandising) da empresa e o painel de Produtos e Stock.',
  campos: [
    { nome: 'ativo', rotulo: 'Visibilidade PDV ativa', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'produtos_stock_ativo', rotulo: 'Painel de Produtos e Stock ativo', tipo: 'booleano', padrao: false, lista: true, ajuda: 'Desligado: o painel some e novos registos de levantamento são recusados; os existentes ficam.' },
    { nome: 'ativado_por', rotulo: 'Ativado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'ativado_em', rotulo: 'Ativado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'desativado_por', rotulo: 'Desativado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'desativado_em', rotulo: 'Desativado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      const repetida = servicos.store.todos('vis_config_empresa').find((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa);
      if (repetida) { erros.ativo = 'Esta empresa já tem a sua configuração; edite essa.'; return; }
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      const antes = atual?.ativo === true;
      const depois = final.ativo === true;
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, (atual?.[k] ?? null) as Valor);
      const agora = new Date().toISOString();
      if (depois && !antes) { pondo('ativado_por', usuario.id); pondo('ativado_em', agora); }
      else if (!depois && (antes || !atual)) { if (atual) { pondo('desativado_por', usuario.id); pondo('desativado_em', agora); } }
    },
  },
});
