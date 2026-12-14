import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroAlterarExecucao, valorAnteriorExecucao } from '../execucao-roteiro.ts';

const SO_SERVIDOR = ['pessoa_nome', 'pontos_ganhos', 'iniciado_em', 'concluido_em', 'corrigido', 'corrigido_em', 'corrigido_por_nome', 'valor_anterior'];

/**
 * Execução de um passo do roteiro da ação (réplica de ExecucaoRoteiroCampo do Base44): ação, passo e envio (request_id, único)
 * obrigatórios; a promotora regista as suas respostas; nome, pontos e horas vêm do servidor. Um passo concluído só a supervisão
 * corrige, com motivo, e o valor anterior fica guardado. Um passo por ação, pessoa e item.
 */
export const execucoesRoteiroCampo = definirRecurso({
  nome: 'execucoes_roteiro_campo',
  rotulo: 'Execução do roteiro',
  singular: 'Passo executado',
  icone: 'lista',
  campoTitulo: 'roteiro_titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Passos do roteiro da ação executados pelas promotoras.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'roteiro_item_id', rotulo: 'Passo do roteiro', tipo: 'texto', max: 80, obrigatorio: true, filtro: true },
    { nome: 'roteiro_titulo', rotulo: 'Passo', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'resposta', rotulo: 'Resposta', tipo: 'textoLongo', max: 4000 },
    { nome: 'resposta_opcao', rotulo: 'Opção escolhida', tipo: 'texto', max: 200 },
    { nome: 'resposta_numero', rotulo: 'Resposta numérica', tipo: 'numero' },
    { nome: 'resposta_lista', rotulo: 'Respostas (lista)', tipo: 'textoLongo', max: 4000 },
    { nome: 'concluido', rotulo: 'Concluído', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos ganhos', tipo: 'numero', padrao: 0, somenteLeitura: true },
    { nome: 'evidencia_foto_id', rotulo: 'Foto de evidência', tipo: 'ref', ref: 'fotos_acao' },
    { nome: 'iniciado_em', rotulo: 'Iniciado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'concluido_em', rotulo: 'Concluído em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', obrigatorio: true, max: 64, oculto: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [op('ONLINE', 'Online', 'verde'), op('OFFLINE', 'Offline', 'amarelo')], padrao: 'ONLINE' },
    { nome: 'corrigido', rotulo: 'Corrigido', tipo: 'booleano', padrao: false, somenteLeitura: true },
    { nome: 'corrigido_em', rotulo: 'Corrigido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'corrigido_por_nome', rotulo: 'Corrigido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'motivo_correcao', rotulo: 'Motivo da correção', tipo: 'texto', max: 500 },
    { nome: 'valor_anterior', rotulo: 'Valor anterior', tipo: 'textoLongo', max: 4000, somenteLeitura: true },
  ],
  unicos: [['request_id']],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      const agora = new Date().toISOString();
      if (atual) {
        for (const k of ['acao_id', 'roteiro_item_id', 'colaborador_id', 'request_id']) {
          if (k in valores && valores[k] !== atual[k]) { erros[k] = 'Este campo não se altera.'; return; }
        }
        const concluidoAntes = atual.concluido === true || atual.concluido === 1;
        for (const k of SO_SERVIDOR) fixar(k, (atual[k] as string | number | null | undefined) ?? null);
        const e = erroAlterarExecucao({ concluido: concluidoAntes, veEquipa: veEquipa(pode), motivo: vazio(final.motivo_correcao) ? null : String(final.motivo_correcao) });
        if (e) { erros.motivo_correcao = e; return; }
        if (concluidoAntes) {
          fixar('corrigido', true); fixar('corrigido_em', agora); fixar('corrigido_por_nome', usuario.nome ?? null);
          fixar('valor_anterior', valorAnteriorExecucao(atual as never));
        } else if (final.concluido === true || final.concluido === 1) fixar('concluido_em', agora);
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let acao = null; let pessoa = null;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { acao = null; }
      if (!acao) { erros.acao_id = 'Ação inexistente.'; return; }
      if (final.colaborador_id) {
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      }
      const repetido = servicos.store.todos('execucoes_roteiro_campo').some((x) => x.acao_id === final.acao_id && x.roteiro_item_id === final.roteiro_item_id && (x.colaborador_id ?? null) === (final.colaborador_id ?? null));
      if (repetido) { erros.roteiro_item_id = 'Este passo já foi registado para esta pessoa; atualize o registo existente.'; return; }
      for (const k of SO_SERVIDOR) fixar(k, k === 'pontos_ganhos' ? 0 : k === 'corrigido' ? false : null);
      fixar('pessoa_nome', pessoa ? String(pessoa.nome ?? '') : usuario.nome ?? null);
      fixar('iniciado_em', agora);
      if (final.concluido === true || final.concluido === 1) fixar('concluido_em', agora);
      fixar('motivo_correcao', null);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um passo executado não se arquiva.'); },
  },
});
