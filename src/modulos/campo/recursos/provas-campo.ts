import { definirRecurso } from '../../../nucleo/definir.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';

const SO_SERVIDOR = ['acao_nome', 'promotora_nome', 'promotora_user_id'];

/**
 * Prova de produto (réplica de ProvaCampo do Base44): ação, produto e data obrigatórios, quantidade positiva (por omissão 1), local, cliente,
 * observações e feedback do consumidor. Ação, nome e acesso da promotora vêm do servidor; quem não vê a equipa só grava e lê as suas.
 */
export const provasCampo = definirRecurso({
  nome: 'provas_campo',
  rotulo: 'Provas de produto',
  singular: 'Prova de produto',
  icone: 'copo',
  campoTitulo: 'produto_nome',
  ordemPadrao: '-data',
  descricao: 'Provas de produto dadas aos consumidores em cada ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'promotora_user_id', rotulo: 'Acesso da promotora', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'produto_id', rotulo: 'Produto (id)', tipo: 'texto', max: 80 },
    { nome: 'produto_nome', rotulo: 'Produto', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', padrao: 1, lista: true },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'texto', max: 40 },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', max: 200 },
    { nome: 'local', rotulo: 'Local', tipo: 'texto', max: 200, lista: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 2000 },
    { nome: 'feedback_consumidor', rotulo: 'Feedback do consumidor', tipo: 'textoLongo', max: 2000 },
  ],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'acao_id' in valores && valores.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
      if (atual && 'colaborador_id' in valores && valores.colaborador_id !== atual.colaborador_id) { erros.colaborador_id = 'A promotora não se altera.'; return; }
      if (!atual) { const e = fixarColaborador(ctx); if (e) { erros.colaborador_id = e; return; } }
      if (!(Number(final.quantidade) > 0)) erros.quantidade = 'A quantidade tem de ser maior que zero.';
      if (!final.data) fixar('data', dataDeLuanda());
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa = null;
      if (final.colaborador_id) {
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      }
      for (const k of SO_SERVIDOR) fixar(k, atual ? ((atual[k] as string | null | undefined) ?? null) : null);
      fixar('acao_nome', String(acao.nome ?? ''));
      if (!atual) { fixar('promotora_nome', pessoa ? String(pessoa.nome ?? '') : usuario.nome ?? null); fixar('promotora_user_id', usuario.id ?? null); }
    },
  },
});
