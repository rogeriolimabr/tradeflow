import { definirRecurso } from '../../../nucleo/definir.ts';

/**
 * Mensagem do supervisor (réplica de MensagemSupervisorCampo): ação e texto obrigatórios; quem envia (id, nome, e-mail e função)
 * e o nome da ação vêm sempre do servidor. Só o remetente e o destinatário a leem (como no Base44). O destinatário marca-a como
 * lida (a hora é do servidor, uma só vez); o resto da mensagem nunca se altera. Não se apaga.
 */
export const mensagensSupervisorCampo = definirRecurso({
  nome: 'mensagens_supervisor_campo',
  rotulo: 'Mensagens do supervisor',
  singular: 'Mensagem',
  icone: 'lista',
  campoTitulo: 'texto',
  ordemPadrao: '-criado_em',
  descricao: 'Mensagens entre supervisor e promotoras no âmbito de uma ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'de_user_id', rotulo: 'De (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'de_nome', rotulo: 'De', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'de_email', rotulo: 'E-mail de quem enviou', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'de_tipo', rotulo: 'Função de quem enviou', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'para_user_id', rotulo: 'Para (id)', tipo: 'texto', max: 80, filtro: true },
    { nome: 'para_nome', rotulo: 'Para', tipo: 'texto', max: 200, lista: true },
    { nome: 'para_email', rotulo: 'E-mail do destinatário', tipo: 'texto', max: 200 },
    { nome: 'texto', rotulo: 'Mensagem', tipo: 'textoLongo', obrigatorio: true, max: 1000 },
    { nome: 'lida_em', rotulo: 'Lida em', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  escopo: (r, { usuario }) => !!usuario.id && (r.de_user_id === usuario.id || r.para_user_id === usuario.id),
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (!usuario.id) { falhar(401, 'Sessão necessária.'); return; }
      if (atual) {
        for (const k of ['acao_id', 'de_user_id', 'para_user_id', 'para_nome', 'para_email', 'texto']) {
          if (String(final[k] ?? '') !== String(atual[k] ?? '')) { falhar(422, 'Uma mensagem enviada não se altera.'); return; }
        }
        if (atual.lida_em) { fixar('lida_em', String(atual.lida_em)); return; }
        if (atual.para_user_id !== usuario.id) { falhar(403, 'Só o destinatário marca a mensagem como lida.'); return; }
        fixar('lida_em', new Date().toISOString());
        return;
      }
      fixar('texto', String(final.texto ?? '').trim());
      if (!final.texto) { erros.texto = 'Escreva a mensagem.'; return; }
      const acao = servicos.store.todos('acoes_campo').find((r) => !r.arquivado && r.id === final.acao_id && r.empresa_id === usuario.empresa_id);
      if (!acao) { erros.acao_id = 'Ação desconhecida.'; return; }
      fixar('acao_nome', String(acao.nome ?? ''));
      fixar('de_user_id', usuario.id); fixar('de_nome', String(usuario.nome ?? '')); fixar('de_email', String(usuario.email ?? '')); fixar('de_tipo', String(usuario.papel ?? ''));
      fixar('lida_em', null);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma mensagem não se apaga.'); },
  },
});
