import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda } from '../regras.js';
import { errosPrecoLoja } from '../estoque-loja.ts';

/**
 * Preço por loja e produto da ação (réplica de PrecoLojaCampo do Base44): o nosso preço e o do concorrente, com a origem (confirmado, estimado
 * ou editado). Um registo por ação+loja+produto; quem atualizou, quando e o dia vêm do servidor.
 */
export const precosLojaCampo = definirRecurso({
  nome: 'precos_loja_campo',
  rotulo: 'Preços por loja',
  singular: 'Preço por loja',
  icone: 'moeda',
  campoTitulo: 'produto_nome',
  ordemPadrao: '-atualizado_por_em',
  descricao: 'Preço praticado e preço do concorrente por loja e produto de cada ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'loja', rotulo: 'Loja', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto (id)', tipo: 'texto', max: 80, obrigatorio: true },
    { nome: 'ean', rotulo: 'Código de barras', tipo: 'texto', max: 32 },
    { nome: 'produto_nome', rotulo: 'Produto', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'preco_nosso', rotulo: 'Nosso preço (Kz)', tipo: 'moeda', min: 0, padrao: 0, lista: true },
    { nome: 'preco_concorrente', rotulo: 'Preço do concorrente (Kz)', tipo: 'moeda', min: 0, padrao: 0, lista: true },
    { nome: 'marca_concorrente', rotulo: 'Marca do concorrente', tipo: 'texto', max: 120 },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [op('confirmado', 'Confirmado', 'verde'), op('estimado', 'Estimado', 'amarelo'), op('editado', 'Editado', 'azul')], padrao: 'confirmado', lista: true, filtro: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', max: 300 },
    { nome: 'atualizado_por_id', rotulo: 'Atualizado por (id)', tipo: 'texto', max: 64, somenteLeitura: true, oculto: true },
    { nome: 'atualizado_por_nome', rotulo: 'Atualizado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'atualizado_por_em', rotulo: 'Atualizado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
  ],
  unicos: [['acao_id', 'loja', 'produto_id']],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) for (const k of ['acao_id', 'loja', 'produto_id']) if (k in valores && valores[k] !== atual[k]) { erros[k] = 'Não se altera depois de criado.'; return; }
      const num = (k: string) => (vazio(final[k]) ? null : Number(final[k]));
      Object.assign(erros, errosPrecoLoja({ precoNosso: num('preco_nosso'), precoConcorrente: num('preco_concorrente'), origem: vazio(final.origem) ? null : String(final.origem) }));
      if (Object.keys(erros).length) return;
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      fixar('loja', String(final.loja).trim());
      fixar('atualizado_por_id', usuario.id ?? null); fixar('atualizado_por_nome', usuario.nome ?? null);
      fixar('atualizado_por_em', new Date().toISOString()); fixar('data', dataDeLuanda());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um preço de loja não se arquiva.'); },
  },
});
