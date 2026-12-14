import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { erroFinalizarDia, ficaSemCheckout, normalizarRespostas, resumoDasRespostas } from '../diario-campo.ts';

const ESTADOS = [op('RASCUNHO', 'Dia aberto', 'amarelo'), op('FINALIZADO', 'Finalizado', 'verde'), op('SEM_CHECKOUT', 'Sem check-out', 'vermelho'), op('FECHADO_AUTO', 'Fechado automaticamente', 'cinza')];
const SO_SERVIDOR = ['status', 'data', 'checkin_em', 'checkout_em', 'colaborador_nome', 'acao_nome', 'conquistas', 'dificuldades', 'sugestoes', 'pontos_ganhos', 'motivo_fechamento', 'fechado_por_nome'];
// tipo-unknown: texto vindo do cliente, validado por normalizarRespostas
const safeJson = (v: unknown): unknown => { try { return JSON.parse(String(v ?? '[]')); } catch { return []; } };

/**
 * Diário do dia (réplica de RegistroDiarioCampo / diarioCampo do Base44): criar = check-in diário (um por pessoa e dia, repetir devolve o mesmo;
 * hora, dia e nomes do servidor; rascunhos de dias anteriores passam a SEM_CHECKOUT); a ação `finalizar` faz o check-out com as respostas da reflexão.
 * Os pontos do dia (regra de pontos, T15) e as perguntas por IA ficam para depois.
 */
export const registosDiarios = definirRecurso({
  nome: 'registos_diarios',
  rotulo: 'Diário do dia',
  singular: 'Registo do dia',
  icone: 'livro',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Check-in e check-out do dia de cada pessoa, com a reflexão final.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'checkin_em', rotulo: 'Check-in', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'checkout_em', rotulo: 'Check-out', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'RASCUNHO', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', ajuda: 'Lista JSON das respostas da reflexão (até 20); escreve-se enquanto o dia está aberto e fecha-se com «Finalizar o dia».' },
    { nome: 'conquistas', rotulo: 'Conquistas', tipo: 'textoLongo', somenteLeitura: true },
    { nome: 'dificuldades', rotulo: 'Dificuldades', tipo: 'textoLongo', somenteLeitura: true },
    { nome: 'sugestoes', rotulo: 'Sugestões', tipo: 'textoLongo', somenteLeitura: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos do dia', tipo: 'numero', padrao: '0', somenteLeitura: true },
    { nome: 'motivo_fechamento', rotulo: 'Motivo do fecho', tipo: 'texto', max: 500, somenteLeitura: true },
    { nome: 'fechado_por_nome', rotulo: 'Fechado por', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Dias por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // só as respostas se escrevem, enquanto o dia está aberto; o resto muda pela ação finalizar
        for (const k of Object.keys(valores)) {
          if (k === 'respostas_json' && atual.status === 'RASCUNHO') { fixar(k, JSON.stringify(normalizarRespostas(safeJson(valores[k])))); continue; }
          fixar(k, (atual[k] as string | null | undefined) ?? null);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      let acaoNome: string | null = null;
      if (final.acao_id) {
        try { acaoNome = String(servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)).nome ?? ''); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      }
      const hoje = dataDeLuanda();
      const doDono = servicos.store.todos('registos_diarios').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.colaborador_id === final.colaborador_id);
      for (const r of doDono) { // rascunhos de dias anteriores deixam de ocupar o ecrã do dia
        if (ficaSemCheckout(r, hoje)) servicos.registros.atualizar(usuario, 'registos_diarios', String(r.id), {}, { porServico: true, definir: { status: 'SEM_CHECKOUT' } });
      }
      if (doDono.some((r) => r.data === hoje && r.checkin_em)) { erros.data = 'O check-in de hoje já foi feito.'; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('respostas_json', null); fixar('status', 'RASCUNHO'); fixar('data', hoje); fixar('pontos_ganhos', 0);
      fixar('checkin_em', new Date().toISOString()); fixar('colaborador_nome', String(pessoa.nome ?? '')); fixar('acao_nome', acaoNome);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'O diário não se arquiva.'); },
  },
  acoes: [
    ((): DefAcao => ({
      chave: 'finalizar', rotulo: 'Finalizar o dia', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'RASCUNHO',
      executar: ({ registro, usuario, servicos, falhar }) => {
        const agora = new Date().toISOString();
        const e = erroFinalizarDia({ checkinEm: String(registro.checkin_em ?? ''), checkoutEm: null, data: String(registro.data ?? ''), hoje: dataDeLuanda(), agora });
        if (e) falhar(e.status, e.erro);
        const respostas = normalizarRespostas(safeJson(registro.respostas_json));
        return servicos.registros.atualizar(usuario, 'registos_diarios', String(registro.id), {}, { porServico: true, definir: {
          status: 'FINALIZADO', checkout_em: agora, respostas_json: JSON.stringify(respostas), ...resumoDasRespostas(respostas),
        } });
      },
    }))(),
  ],
});
