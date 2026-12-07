import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { SITUACAO_PRODUTO, SITUACOES_RUPTURA, OCORRENCIA_DO_LEVANTAMENTO, STATUS_FECHADOS } from '../opcoes.js';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';

/** Levantamento de um produto na loja durante a visita: situação, stock, frentes, preço e validade. */
export const levantamentos = definirRecurso({
  nome: 'levantamentos',
  rotulo: 'Levantamentos',
  singular: 'Levantamento',
  icone: 'checklist',
  campoTitulo: 'situacao',
  ordemPadrao: '-data',
  descricao: 'Situação de cada produto em cada visita. Stock e preço só entram se forem vistos (vazio = não medido).',
  campos: [
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'visitas', filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', lista: true, filtro: true },
    { nome: 'produto_descricao', rotulo: 'Produto (como foi lido)', tipo: 'texto', max: 200, busca: true, ajuda: 'Só quando o produto ainda não existe no catálogo.' },
    { nome: 'ean_lido', rotulo: 'Código lido', tipo: 'texto', max: 20, busca: true },
    { nome: 'situacao', rotulo: 'Situação', tipo: 'enum', opcoes: SITUACAO_PRODUTO, obrigatorio: true, lista: true, filtro: true },
    { nome: 'estoque_qtd', rotulo: 'Stock na loja (un.)', tipo: 'numero', min: 0, lista: true },
    { nome: 'frentes', rotulo: 'Frentes', tipo: 'inteiro', min: 0, max: 999, lista: true },
    { nome: 'preco_kz', rotulo: 'Preço na prateleira (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'validade', rotulo: 'Validade mais próxima', tipo: 'data' },
    { nome: 'fora_sortido', rotulo: 'Fora do sortido da loja', tipo: 'booleano' },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true, secao: 'Contexto' },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true, secao: 'Contexto' },
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true, secao: 'Contexto' },
    { nome: 'situacao_anterior', rotulo: 'Situação antes da correção', tipo: 'texto', somenteLeitura: true, secao: 'Contexto' },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id'], ['visita_id', 'produto_id']],
  escopo: escopoDoColaborador,
  validar(r) {
    return vazio(r.produto_id) && vazio(r.produto_descricao) ? { produto_id: 'Escolha o produto (ou escreva como está na embalagem).' } : {};
  },
  pendencias: [
    { chave: 'ruptura', rotulo: 'Em ruptura', teste: (r) => SITUACOES_RUPTURA.includes(r.situacao) },
    { chave: 'sem_produto', rotulo: 'Produto fora do catálogo', teste: (r) => vazio(r.produto_id) },
    { chave: 'vencimento', rotulo: 'Vencido ou a vencer', teste: (r) => ['VENCIDO', 'VENCIMENTO', 'PROXIMO_VENCIMENTO'].includes(r.situacao) },
    { chave: 'sem_visita', rotulo: 'Sem visita (registo antigo)', teste: (r) => vazio(r.visita_id) },
  ],
  distribuicoes: [{ titulo: 'Situação dos produtos', campo: 'situacao' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      if (vazio(final.visita_id) || erros.visita_id) return;
      let visita = null;
      try { visita = servicos.registros.obterNoEscopo(usuario, 'visitas', final.visita_id); } catch { erros.visita_id = 'Visita inexistente ou de outra pessoa.'; return; }
      if (visita.status === 'CONCLUIDA' && !veEquipa(pode) && (!atual || 'situacao' in valores)) erros.visita_id = 'A visita já foi fechada.';
      // A loja, a data e o colaborador vêm da visita: uma única fonte.
      for (const k of ['loja_id', 'data', 'colaborador_id']) { valores[k] = visita[k] ?? null; final[k] = valores[k]; }
    },
    // Ruptura ou validade → ocorrência automática; se já houver uma aberta (mesma loja, produto e tipo), soma no contador.
    depois({ usuario, acao, registro: l, servicos }) {
      const tipo = OCORRENCIA_DO_LEVANTAMENTO[l.situacao];
      if (acao !== 'criar' || l.arquivado || !tipo || !l.loja_id || !l.produto_id) return;
      const aberta = servicos.store.todos('ocorrencias').find((o) => !o.arquivado && !STATUS_FECHADOS.includes(o.status)
        && o.loja_id === l.loja_id && o.produto_id === l.produto_id && o.tipo === tipo);
      if (aberta) {
        servicos.registros.atualizar(usuario, 'ocorrencias', aberta.id, {}, { porServico: true, definir: { contador: (aberta.contador ?? 1) + 1, ultima_em: new Date().toISOString() } });
        return;
      }
      const produto = servicos.store.obter('produtos', l.produto_id);
      const loja = servicos.store.obter('lojas', l.loja_id);
      const rotulo = SITUACAO_PRODUTO.find((o) => o.valor === l.situacao)?.rotulo ?? l.situacao;
      servicos.registros.criar(usuario, 'ocorrencias', {
        empresa_id: l.empresa_id, titulo: `${rotulo}: ${produto?.nome ?? 'produto'}`.slice(0, 200), tipo,
        prioridade: l.situacao === 'RUPTURA_TOTAL' || l.situacao === 'VENCIDO' ? 'ALTA' : 'MEDIA',
        loja_id: l.loja_id, produto_id: l.produto_id, visita_id: l.visita_id, colaborador_id: l.colaborador_id,
        responsavel_id: loja?.supervisor_id ?? undefined, data_ocorrencia: l.data,
        descricao: `${rotulo} — ${produto?.nome ?? ''} em ${loja?.nome ?? ''}`,
      }, { porServico: true, definir: { origem: 'SISTEMA', levantamento_id: l.id } });
    },
  },
});
