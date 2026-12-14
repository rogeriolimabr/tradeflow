import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { errosMecanica } from '../mecanica-voucher.ts';

/**
 * Mecânica de vouchers de uma ação (réplica de MecanicaVoucher): embalagens por voucher e limites (0 = sem limite).
 * Só a gestão grava; uma mecânica ativa por ação; a ação não muda; nome da ação e quem configurou vêm do servidor.
 */
export const mecanicasVoucher = definirRecurso({
  nome: 'mecanicas_voucher',
  rotulo: 'Mecânicas de vouchers',
  singular: 'Mecânica de vouchers',
  icone: 'etiqueta',
  campoTitulo: 'acao_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Regras de vouchers de uma ação: embalagens por voucher e limites por pessoa e por dia.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'embalagens_por_voucher', rotulo: 'Embalagens por voucher', tipo: 'inteiro', min: 1, padrao: 1, lista: true },
    { nome: 'limite_vouchers_por_participante', rotulo: 'Limite por participante', tipo: 'inteiro', min: 0, padrao: 0, ajuda: '0 = sem limite.' },
    { nome: 'voucher_max_por_dia', rotulo: 'Máximo de vouchers por dia', tipo: 'inteiro', min: 0, padrao: 0, ajuda: '0 = sem limite.' },
    { nome: 'descricao_mecanica', rotulo: 'Descrição', tipo: 'texto', max: 1000 },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true },
    { nome: 'configurado_por_id', rotulo: 'Configurado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'configurado_por_nome', rotulo: 'Configurado por', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      if (atual && final.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera: arquive e crie outra.'; return; }
      Object.assign(erros, errosMecanica(final));
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      if (Object.keys(erros).length) return;
      if (final.ativo !== false) {
        const outra = servicos.store.todos('mecanicas_voucher').find((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === (atual?.empresa_id ?? usuario.empresa_id) && r.acao_id === final.acao_id && r.ativo !== false && r.ativo !== 0);
        if (outra) { erros.acao_id = 'Esta ação já tem uma mecânica ativa; edite essa.'; return; }
      }
      for (const [k, v] of Object.entries({ acao_nome: String(acao.nome ?? ''), configurado_por_id: usuario.id, configurado_por_nome: usuario.nome })) { valores[k] = v; final[k] = v; }
      if (vazio(final.embalagens_por_voucher)) { valores.embalagens_por_voucher = 1; final.embalagens_por_voucher = 1; }
    },
  },
});
