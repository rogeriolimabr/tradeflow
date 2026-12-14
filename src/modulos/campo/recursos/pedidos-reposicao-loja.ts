import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, veEquipa } from '../regras.js';
import { erroDecidirReposicao, erroQuantidadePedido } from '../estoque-loja.ts';

const SO_SERVIDOR = ['status', 'acao_nome', 'solicitado_por_nome', 'solicitado_por_user_id', 'atendido_por_nome', 'atendido_em', 'data'];

/**
 * Pedido de reposição da loja (réplica de PedidoReposicaoLoja do Base44): quem está na loja pede reposição de um produto da ação. Nasce ABERTO
 * em nome de quem pede; só a supervisão atende ou cancela (quem e quando ficam registados). Só se altera ou arquiva enquanto aberto.
 */
export const pedidosReposicaoLoja = definirRecurso({
  nome: 'pedidos_reposicao_loja',
  rotulo: 'Pedidos de reposição',
  singular: 'Pedido de reposição',
  icone: 'caixa',
  campoTitulo: 'produto_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de reposição de produto por loja, a atender pela supervisão.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ponto', rotulo: 'Loja', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'produto_id', rotulo: 'Produto (id)', tipo: 'texto', max: 80 },
    { nome: 'produto_nome', rotulo: 'Produto', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'texto', max: 20, padrao: 'UN' },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', padrao: 1, lista: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', max: 500 },
    { nome: 'cobertura_dias', rotulo: 'Cobertura (dias)', tipo: 'numero', min: 0 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ABERTO', 'Aberto', 'amarelo'), op('ATENDIDO', 'Atendido', 'verde'), op('CANCELADO', 'Cancelado', 'cinza')], padrao: 'ABERTO', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'solicitado_por_nome', rotulo: 'Pedido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'solicitado_por_user_id', rotulo: 'Pedido por (id)', tipo: 'texto', max: 64, somenteLeitura: true, oculto: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
    { nome: 'atendido_por_nome', rotulo: 'Decidido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'atendido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 1000 },
  ],
  escopo: (registro, { usuario, pode }) => veEquipa(pode) || registro.solicitado_por_user_id === usuario.id,
  pendencias: [{ chave: 'abertos', rotulo: 'Pedidos por atender', teste: (r) => r.status === 'ABERTO' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const k of [...SO_SERVIDOR, 'acao_id']) fixar(k, (atual[k] as string | number | null | undefined) ?? null);
        if (atual.status !== 'ABERTO') { erros.status = 'O pedido já foi decidido.'; return; }
      }
      const eq = erroQuantidadePedido(vazio(final.quantidade) ? null : Number(final.quantidade));
      if (eq) { erros.quantidade = eq; return; }
      if (atual) return;
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('status', 'ABERTO'); fixar('acao_nome', String(acao.nome ?? '')); fixar('data', dataDeLuanda());
      fixar('solicitado_por_nome', usuario.nome ?? null); fixar('solicitado_por_user_id', usuario.id ?? null);
      fixar('unidade', vazio(final.unidade) ? 'UN' : String(final.unidade).trim());
    },
    antesDeArquivar({ atual, falhar }) { if (atual.status !== 'ABERTO') falhar(422, 'Só se arquiva um pedido aberto.'); },
  },
  acoes: (['ATENDIDO', 'CANCELADO'] as const).map((para): DefAcao => ({
    chave: para === 'ATENDIDO' ? 'atender' : 'cancelar',
    rotulo: para === 'ATENDIDO' ? 'Marcar como atendido' : 'Cancelar pedido', icone: 'acao', permissao: 'editar',
    tom: para === 'CANCELADO' ? 'perigo' : undefined,
    visivel: (r) => r.status === 'ABERTO',
    executar: ({ registro, usuario, servicos, pode, falhar }) => {
      const e = erroDecidirReposicao({ veEquipa: veEquipa(pode), estado: String(registro.status ?? '') });
      if (e) falhar(e.status, e.erro);
      return servicos.registros.atualizar(usuario, 'pedidos_reposicao_loja', String(registro.id), {}, { porServico: true, definir: { status: para, atendido_por_nome: usuario.nome, atendido_em: new Date().toISOString() } });
    },
  })),
});
