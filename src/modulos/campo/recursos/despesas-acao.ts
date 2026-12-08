import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';

/**
 * Despesas da ação (réplica de DespesaAcao / gerirAcao 'despesa' do Base44): orçamento = Σ planeado,
 * custo real = Σ realizado, ambos recalculados na ação a cada gravação (o ROI vai atrás). Kz inteiros.
 * A ação não muda depois de criada; a categoria é aberta (omissão «outros»).
 */
export const despesasAcao = definirRecurso({
  nome: 'despesas_acao',
  rotulo: 'Despesas da ação',
  singular: 'Despesa',
  icone: 'moeda',
  campoTitulo: 'descricao_item',
  ordemPadrao: '-data',
  descricao: 'Despesas planeadas e realizadas de cada ação; somam no orçamento e no custo real da ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 40, padrao: 'outros', lista: true, filtro: true },
    { nome: 'descricao_item', rotulo: 'Descrição do item', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'valor_planejado', rotulo: 'Valor planeado (Kz)', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'valor_realizado', rotulo: 'Valor realizado (Kz)', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'data', rotulo: 'Data da despesa', tipo: 'data', lista: true },
    { nome: 'comprovante_url', rotulo: 'Comprovativo (URL)', tipo: 'texto', max: 500 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      if (atual && 'acao_id' in valores && valores.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { if (!erros.acao_id) erros.acao_id = 'Ação inexistente.'; return; }
      if (vazio(final.data)) { const d = new Date().toISOString().slice(0, 10); valores.data = d; final.data = d; }
    },
    // A ação refaz as contas (orçamento, custo real, ROI) ao gravar.
    depois(ctx) {
      const id = String(ctx.registro.acao_id ?? '');
      if (id) ctx.servicos.registros.atualizar(ctx.usuario, 'acoes_campo', id, {}, { porServico: true });
    },
  },
});
