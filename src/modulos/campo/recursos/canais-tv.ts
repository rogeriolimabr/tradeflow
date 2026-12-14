import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { errosCanalTv, mesmoNomeCanal } from '../tv.ts';

/**
 * Canal da TV TradeFlow (réplica de CanalTVTradeFlow): o nome é a chave que liga os conteúdos ao canal, por isso é único na empresa
 * (sem distinguir maiúsculas/acentos) e não muda enquanto houver conteúdos nele. Só a gestão grava.
 * Fica de fora: o card «Melhor do mês» calculado a partir dos pontos (depende de T15) e o canal global entre empresas.
 */
export const canaisTv = definirRecurso({
  nome: 'canais_tv',
  rotulo: 'Canais da TV',
  singular: 'Canal da TV',
  icone: 'video',
  campoTitulo: 'nome',
  ordemPadrao: 'ordem',
  descricao: 'Canais da TV TradeFlow (cores, logótipo e campanha).',
  campos: [
    { nome: 'nome', rotulo: 'Nome do canal', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'logo_url', rotulo: 'Logótipo', tipo: 'texto', max: 600 },
    { nome: 'cor_principal', rotulo: 'Cor principal', tipo: 'texto', max: 7, ajuda: 'Hexadecimal, por exemplo #C8102E.' },
    { nome: 'cor_destaque', rotulo: 'Cor de destaque', tipo: 'texto', max: 7, ajuda: 'Hexadecimal, por exemplo #D4AF37.' },
    { nome: 'imagem_fundo_url', rotulo: 'Imagem de fundo', tipo: 'texto', max: 600 },
    { nome: 'tipografia', rotulo: 'Tipo de letra', tipo: 'texto', max: 60 },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'institucional', rotulo: 'Institucional', tipo: 'booleano', padrao: false, lista: true },
    { nome: 'card_melhor_mes', rotulo: 'Card «Melhor do mês»', tipo: 'booleano', padrao: false },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const nome = String(final.nome ?? '');
      Object.assign(erros, errosCanalTv({
        nome, corPrincipal: String(final.cor_principal ?? ''), corDestaque: String(final.cor_destaque ?? ''),
        enderecos: { logo_url: String(final.logo_url ?? ''), imagem_fundo_url: String(final.imagem_fundo_url ?? '') },
      }));
      if (!vazio(final.acao_id)) {
        try { const a = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); valores.acao_nome = String(a.nome ?? ''); final.acao_nome = valores.acao_nome; } catch { erros.acao_id = 'Ação inexistente.'; }
      } else { valores.acao_nome = null; final.acao_nome = null; }
      if (Object.keys(erros).length) return;
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      if (servicos.store.todos('canais_tv').some((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa && mesmoNomeCanal(String(r.nome), nome))) { erros.nome = 'Já existe um canal com este nome.'; return; }
      if (atual && !mesmoNomeCanal(String(atual.nome), nome) && servicos.store.todos('conteudos_tv').some((r) => !r.arquivado && r.empresa_id === empresa && mesmoNomeCanal(String(r.canal ?? ''), String(atual.nome)))) {
        erros.nome = 'O canal tem conteúdos; o nome não se altera.';
      }
      valores.nome = nome.trim(); final.nome = valores.nome;
    },
  },
});
