import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { veEquipa } from '../regras.js';
import { duracaoSessaoTv } from '../tv.ts';

/**
 * Sessão de visualização da TV (réplica de SessaoTVTradeFlow): uma por aba (session_id), da pessoa ligada. Nasce ATIVA com
 * entrada e último sinal do servidor; o heartbeat só atualiza o último sinal (editar sem mudar o estado); encerrar fixa a saída e
 * a duração em segundos. Encerrada não reabre nem se altera. Só o dono (ou a supervisão) mexe; não se arquiva.
 */
export const sessoesTv = definirRecurso({
  nome: 'sessoes_tv',
  rotulo: 'Sessões da TV',
  singular: 'Sessão da TV',
  icone: 'video',
  campoTitulo: 'session_id',
  ordemPadrao: '-entrou_em',
  descricao: 'Quem está a ver a TV TradeFlow e durante quanto tempo.',
  campos: [
    { nome: 'session_id', rotulo: 'Sessão', tipo: 'texto', obrigatorio: true, max: 100, filtro: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80, somenteLeitura: true, filtro: true },
    { nome: 'user_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'user_email', rotulo: 'E-mail', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'user_role', rotulo: 'Perfil', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'canal', rotulo: 'Canal', tipo: 'texto', max: 120, lista: true, filtro: true },
    { nome: 'entrou_em', rotulo: 'Entrou em', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'ultimo_sinal_em', rotulo: 'Último sinal', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'saiu_em', rotulo: 'Saiu em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', padrao: 'ATIVA', lista: true, filtro: true, opcoes: [op('ATIVA', 'Ativa', 'verde'), op('ENCERRADA', 'Encerrada', 'cinza')] },
    { nome: 'duracao_segundos', rotulo: 'Duração (segundos)', tipo: 'inteiro', min: 0, padrao: 0, somenteLeitura: true, lista: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.id && r.user_id === usuario.id),
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, pode, falhar }) {
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (!usuario.id) { falhar(401, 'Sessão necessária.'); return; }
      const agora = new Date().toISOString();
      if (!atual) {
        fixar('session_id', String(final.session_id ?? '').trim());
        if (!final.session_id) { erros.session_id = 'Indique a sessão.'; return; }
        if (servicos.store.todos('sessoes_tv').some((r) => r.empresa_id === usuario.empresa_id && r.user_id === usuario.id && r.session_id === final.session_id)) { falhar(409, 'Esta sessão já existe.'); return; }
        fixar('user_id', usuario.id); fixar('user_nome', usuario.nome ?? null); fixar('user_email', String(usuario.email ?? '')); fixar('user_role', String(usuario.papel ?? ''));
        fixar('entrou_em', agora); fixar('ultimo_sinal_em', agora); fixar('saiu_em', null); fixar('status', 'ATIVA'); fixar('duracao_segundos', 0);
        return;
      }
      if (atual.user_id !== usuario.id && !veEquipa(pode)) { falhar(403, 'Só o dono mexe na sessão.'); return; }
      if (atual.status === 'ENCERRADA') { falhar(422, 'Uma sessão encerrada não se altera.'); return; }
      for (const k of ['session_id', 'user_id', 'user_nome', 'user_email', 'user_role', 'entrou_em']) fixar(k, (atual[k] as string | null) ?? null);
      if (final.status === 'ENCERRADA') {
        fixar('saiu_em', agora); fixar('ultimo_sinal_em', agora); fixar('duracao_segundos', duracaoSessaoTv(String(atual.entrou_em), agora));
      } else { fixar('status', 'ATIVA'); fixar('saiu_em', null); fixar('duracao_segundos', 0); fixar('ultimo_sinal_em', agora); }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma sessão da TV não se arquiva.'); },
  },
});
