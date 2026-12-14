import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { decidirExposicao, semanaDeLuanda } from '../guias-avisos.ts';
import { veEquipa } from '../regras.js';

const ORIGENS = [op('AUTO', 'Automática', 'azul'), op('MANUAL', 'Aberta pelo menu', 'cinza'), op('SUPORTE', 'Indicada pelo suporte', 'amarelo')];

/**
 * Exposição de um guia ou treinamento (réplica de ExposicaoGuiaCampo/guiaExposicaoCampo «verificar»): quem viu, a semana de Luanda
 * (segunda a domingo) e a hora vêm do servidor. A exposição AUTOMÁTICA conta para o limite de 2 por semana e por item (a 3.ª é
 * recusada com 409), e uma repetida em menos de 10 minutos não conta (409, o painel carregado duas vezes). MANUAL e SUPORTE não
 * contam. Imutável e sem apagar; cada pessoa vê as suas, a supervisão vê todas.
 */
export const exposicoesGuiaCampo = definirRecurso({
  nome: 'exposicoes_guia_campo',
  rotulo: 'Exposições de guias',
  singular: 'Exposição de guia',
  icone: 'lista',
  campoTitulo: 'item_titulo',
  ordemPadrao: '-data_hora',
  descricao: 'Quantas vezes cada pessoa viu cada guia ou treinamento na semana.',
  campos: [
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80, somenteLeitura: true, filtro: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'semana_iso', rotulo: 'Semana (segunda-feira)', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'item_id', rotulo: 'Item', tipo: 'texto', obrigatorio: true, max: 100, filtro: true },
    { nome: 'item_titulo', rotulo: 'Título do item', tipo: 'texto', max: 300, lista: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: ORIGENS, padrao: 'AUTO', lista: true, filtro: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.id && r.user_id === usuario.id),
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Uma exposição registada não se altera.'); return; }
      if (!usuario.id) { falhar(401, 'Sessão necessária.'); return; }
      fixar('item_id', String(final.item_id ?? '').trim());
      if (!final.item_id) { erros.item_id = 'Indique o item.'; return; }
      const agora = new Date();
      const semana = semanaDeLuanda(agora);
      const origem = String(final.origem ?? 'AUTO');
      const deste = servicos.store.todos('exposicoes_guia_campo').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.user_id === usuario.id
        && r.item_id === final.item_id && r.semana_iso === semana && r.origem === 'AUTO');
      const ultima = deste.map((r) => String(r.data_hora)).sort().pop() ?? null;
      const decisao = decidirExposicao(origem, deste.length, ultima, agora);
      if (decisao === 'LIMITE') { falhar(409, 'Este guia já apareceu o máximo de vezes nesta semana.'); return; }
      if (decisao === 'DUPLICADA') { falhar(409, 'Esta exposição já foi registada há instantes.'); return; }
      fixar('user_id', usuario.id); fixar('email', String(usuario.email ?? '')); fixar('semana_iso', semana); fixar('data_hora', agora.toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma exposição registada não se arquiva.'); },
  },
});
