import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { escopoDoColaborador, fixarColaborador, dataDeLuanda } from '../regras.js';
import { foraDoSortido } from '../sortido-rede.ts';
import { statusDoItem, validarCheckItem, hashBlocoItem } from '../checkitens.ts';

/**
 * Itens do Check Diário (réplica de CheckItem do Base44): um por produto e ficha.
 * O estado é sempre calculado aqui; a loja e o colaborador vêm da ficha.
 */
export const checkItens = definirRecurso({
  nome: 'check_itens',
  rotulo: 'Itens do check',
  singular: 'Item do check',
  icone: 'checklist',
  campoTitulo: 'produto',
  ordemPadrao: '-criado_em',
  descricao: 'Produtos verificados numa visita: stock, frente, preço e validade, com o estado calculado.',
  campos: [
    { nome: 'check_diario_id', rotulo: 'Ficha do check', tipo: 'ref', ref: 'checks_diarios', obrigatorio: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'produto_id', rotulo: 'Produto do catálogo', tipo: 'ref', ref: 'produtos', filtro: true },
    { nome: 'produto', rotulo: 'Produto', tipo: 'texto', max: 200, obrigatorio: true, lista: true },
    { nome: 'ean_bipado', rotulo: 'Código de barras lido', tipo: 'texto', max: 32 },
    { nome: 'preco', rotulo: 'Preço (Kz)', tipo: 'inteiro', min: 0, max: 10_000_000, lista: true, ajuda: 'Kz inteiros.' },
    { nome: 'estoque_qtd', rotulo: 'Stock total na loja', tipo: 'inteiro', min: 0, lista: true, ajuda: 'Total na loja (prateleira + armazém). Inclui a frente.' },
    { nome: 'frente', rotulo: 'Frentes (gôndola)', tipo: 'inteiro', min: 0, lista: true },
    { nome: 'validade', rotulo: 'Validade', tipo: 'data' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ABASTECIDO', 'Abastecido', 'verde'), op('BAIXO', 'Baixo', 'amarelo'), op('RUPTURA_TOTAL', 'Ruptura total', 'vermelho'), op('PROXIMO_VENCIMENTO', 'Próximo do vencimento', 'amarelo'), op('VENCIDO', 'Vencido', 'vermelho'), op('OFF', 'Fora de sortido', 'cinza')], somenteLeitura: true, padrao: 'ABASTECIDO', lista: true, filtro: true },
    { nome: 'fora_sortido', rotulo: 'Fora do sortido da rede', tipo: 'booleano', somenteLeitura: true, padrao: false },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 1000 },
    { nome: 'origem_ajuste', rotulo: 'Origem do ajuste de stock', tipo: 'enum', opcoes: [op('FRENTE', 'Stock copiado da frente', 'cinza'), op('MIGRACAO', 'Migração', 'cinza'), op('CONTAGEM', 'Contagem do repositor', 'azul')], ajuda: 'Vazio em registos normais.' },
    { nome: 'ajuste_em', rotulo: 'Data do ajuste', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'ajuste_por', rotulo: 'Autor do ajuste', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'hash_bloco', rotulo: 'Hash do bloco', tipo: 'texto', max: 64, somenteLeitura: true, oculto: true },
    { nome: 'client_write_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_write_id'], ['check_diario_id', 'produto'], ['hash_bloco']],
  escopo: escopoDoColaborador,
  validar: (r) => validarCheckItem(r),
  pendencias: [
    { chave: 'ruptura', rotulo: 'Rupturas totais', teste: (r) => r.status === 'RUPTURA_TOTAL' },
    { chave: 'vencimento', rotulo: 'Vencidos ou a vencer', teste: (r) => r.status === 'VENCIDO' || r.status === 'PROXIMO_VENCIMENTO' },
  ],
  distribuicoes: [{ titulo: 'Itens por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      if (atual && 'check_diario_id' in valores && valores.check_diario_id !== atual.check_diario_id) erros.check_diario_id = 'A ficha não se altera.';
      try {
        const ficha = servicos.registros.obterNoEscopo(usuario, 'checks_diarios', String(final.check_diario_id));
        for (const k of ['loja_id', 'colaborador_id']) { valores[k] = ficha[k] ?? null; final[k] = valores[k]; }
      } catch { if (!erros.check_diario_id) erros.check_diario_id = 'Ficha inexistente ou de outra pessoa.'; }
      const estado = statusDoItem(final.estoque_qtd, final.frente, final.validade as string | null, dataDeLuanda(), atual?.status);
      valores.status = estado; final.status = estado;
      // Ajuste de stock: quem e quando vêm do servidor; só se carimba quando a origem é nova.
      if (final.origem_ajuste && final.origem_ajuste !== atual?.origem_ajuste) {
        valores.ajuste_em = new Date().toISOString(); valores.ajuste_por = String(usuario.nome ?? usuario.id);
      } else if (!final.origem_ajuste) { valores.ajuste_em = null; valores.ajuste_por = null; }
      // Fora do sortido: calculado aqui (loja que usa sortido, sortido da loja > rede, produto do catálogo fora dele).
      // Só ao criar ou ao trocar o produto; numa edição de outro campo mantém o valor gravado (o sortido de hoje não reescreve o do dia da visita).
      let fora = false;
      const manter = !!atual && (final.produto_id ?? null) === (atual.produto_id ?? null);
      if (manter) fora = !!atual.fora_sortido;
      else try {
        const loja = servicos.registros.obterNoEscopo(usuario, 'lojas', String(final.loja_id ?? ''));
        const itens = servicos.store.todos('sortido_rede').filter((r) => !r.arquivado && r.empresa_id === loja.empresa_id).map((r) => ({ rede: r.rede as string | null, loja_id: r.loja_id as string | null, produto_id: String(r.produto_id), ativo: r.ativo as boolean | number | null }));
        fora = foraDoSortido(itens, { id: String(loja.id), rede: loja.rede as string | null, usa_sortido: loja.usa_sortido as boolean | number | null }, final.produto_id as string | null);
      } catch { fora = false; }
      valores.fora_sortido = fora; final.fora_sortido = fora;
      valores.hash_bloco = hashBlocoItem(final); final.hash_bloco = valores.hash_bloco;
    },
    // Os itens mudam o score e as rupturas da ficha: recalcula-a (a ficha refaz as contas ao gravar).
    depois(ctx) {
      if (ctx.acao === 'arquivar' || ctx.acao === 'restaurar' || ctx.acao === 'excluir' || ctx.acao === 'criar' || ctx.acao === 'editar') {
        const id = String(ctx.registro.check_diario_id ?? '');
        if (id) ctx.servicos.registros.atualizar(ctx.usuario, 'checks_diarios', id, {}, { porServico: true });
      }
    },
  },
});
