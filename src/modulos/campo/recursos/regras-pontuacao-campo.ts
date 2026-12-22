import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';

const pontos = (nome: string, rotulo: string, padrao: number, lista = false) => ({ nome, rotulo, tipo: 'inteiro' as const, padrao, min: 0, max: 1000, lista });

/**
 * Regra de pontuação do campo (réplica de RegraPontuacaoCampo): pontos de check-in/check-out (e bónus de pontualidade), de atividade,
 * de substituição, máximo do quiz e bónus do dia completo. Vale para uma ação ou, sem ação, para toda a empresa. Só uma regra ativa
 * por ação (ou uma para a empresa). Só a gestão grava; quem alterou e quando vêm do servidor. Não se apaga: desativa-se.
 */
export const regrasPontuacaoCampo = definirRecurso({
  nome: 'regras_pontuacao_campo',
  rotulo: 'Regras de pontuação',
  singular: 'Regra de pontuação',
  icone: 'lista',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Pontos do ranking do campo, por ação ou para toda a empresa.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'acao_id', rotulo: 'Ação (vazio = toda a empresa)', tipo: 'ref', ref: 'acoes_campo', lista: true, filtro: true },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    pontos('pontos_checkin', 'Pontos do check-in', 5, true),
    pontos('pontos_checkin_pontual', 'Bónus de check-in pontual', 3),
    pontos('pontos_checkout', 'Pontos do check-out', 5, true),
    pontos('pontos_checkout_pontual', 'Bónus de check-out pontual', 2),
    pontos('pontos_atividade', 'Pontos por atividade', 2),
    pontos('pontos_substituicao', 'Pontos de substituição', 5),
    pontos('pontos_quiz_max', 'Máximo de pontos do quiz', 20),
    pontos('bonus_dia_completo', 'Bónus do dia completo', 5),
    { nome: 'atualizado_por_nome', rotulo: 'Atualizado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'atualizado_em', rotulo: 'Atualizado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, entrada }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      fixar('nome', String(final.nome ?? '').trim());
      if (!final.nome) erros.nome = 'Indique o nome.';
      if (!vazio(final.acao_id)) {
        try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      }
      const ativa = !(final.ativo === false || final.ativo === 0);
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? entrada.empresa_id ?? '');
      const acao = vazio(final.acao_id) ? '' : String(final.acao_id);
      const outra = ativa && servicos.store.todos('regras_pontuacao_campo').some((r) => !r.arquivado && r.empresa_id === empresa && r.id !== atual?.id
        && !(r.ativo === false || r.ativo === 0) && String(r.acao_id ?? '') === acao);
      if (outra) erros.acao_id = acao ? 'Esta ação já tem uma regra ativa.' : 'A empresa já tem uma regra ativa; desative-a primeiro.';
      fixar('atualizado_por_nome', String(usuario.nome ?? '')); fixar('atualizado_em', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma regra não se apaga: desative-a.'); },
  },
});
