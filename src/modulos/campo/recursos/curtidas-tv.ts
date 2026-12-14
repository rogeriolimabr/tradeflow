import { definirRecurso } from '../../../nucleo/definir.ts';
import { veEquipa } from '../regras.js';

/**
 * Curtida de um conteúdo da TV (réplica de CurtidaTVCowbell): quem curtiu (id, nome, e-mail), a hora e a categoria do conteúdo
 * vêm do servidor. Uma curtida por pessoa e conteúdo (409 se repetir). Não se altera; só o próprio autor ou a gestão a retira
 * (arquivar). Cada pessoa vê as suas; a supervisão vê todas (o nome de quem curtiu não se mostra aos colegas).
 */
export const curtidasTv = definirRecurso({
  nome: 'curtidas_tv',
  rotulo: 'Curtidas da TV',
  singular: 'Curtida da TV',
  icone: 'lista',
  campoTitulo: 'user_nome',
  ordemPadrao: '-data_hora',
  descricao: 'Quem curtiu cada conteúdo da TV TradeFlow.',
  campos: [
    { nome: 'conteudo_id', rotulo: 'Conteúdo', tipo: 'ref', ref: 'conteudos_tv', obrigatorio: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 40, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80, somenteLeitura: true, filtro: true },
    { nome: 'user_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'user_email', rotulo: 'E-mail', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.id && r.user_id === usuario.id),
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Uma curtida registada não se altera.'); return; }
      if (!usuario.id) { falhar(401, 'Sessão necessária.'); return; }
      let conteudo: Record<string, unknown>; // tipo-unknown: registo genérico do armazenamento
      try { conteudo = servicos.registros.obterNoEscopo(usuario, 'conteudos_tv', String(final.conteudo_id ?? '')); } catch { erros.conteudo_id = 'Conteúdo inexistente.'; return; }
      if (conteudo.pendente_aprovacao || !conteudo.ativo) { erros.conteudo_id = 'Só se curte um conteúdo ativo.'; return; }
      const repetida = servicos.store.todos('curtidas_tv').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.user_id === usuario.id && r.conteudo_id === final.conteudo_id);
      if (repetida) { falhar(409, 'Já curtiu este conteúdo.'); return; }
      fixar('categoria', String(conteudo.categoria ?? '')); fixar('user_id', usuario.id); fixar('user_nome', usuario.nome ?? null);
      fixar('user_email', String(usuario.email ?? '')); fixar('data_hora', new Date().toISOString());
    },
    antesDeArquivar({ atual, usuario, pode, falhar }) {
      if (!veEquipa(pode) && atual?.user_id !== usuario.id) falhar(403, 'Só retira a sua própria curtida.');
    },
  },
});
