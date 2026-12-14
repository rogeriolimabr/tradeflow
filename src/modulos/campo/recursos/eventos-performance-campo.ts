import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador } from '../regras.js';
import { limitarPontosEvento } from '../selos.ts';

/**
 * Evento de performance (réplica de EventoPerformanceCampo / awardPoints): tipo e chave de idempotência obrigatórios (a mesma chave da
 * mesma pessoa não conta duas vezes: único), pontos cortados a −1000..1000, pessoa e hora do servidor. Imutável, sem arquivar.
 */
export const eventosPerformanceCampo = definirRecurso({
  nome: 'eventos_performance_campo',
  rotulo: 'Eventos de performance',
  singular: 'Evento de performance',
  icone: 'lista',
  campoTitulo: 'tipo',
  ordemPadrao: '-data_hora',
  descricao: 'Pontos ganhos ou perdidos pelas pessoas do campo; base do ranking.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'texto', obrigatorio: true, max: 80, lista: true, filtro: true },
    { nome: 'pontos', rotulo: 'Pontos', tipo: 'numero', padrao: 0, lista: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', max: 800 },
    { nome: 'origem_id', rotulo: 'Origem', tipo: 'texto', max: 100 },
    { nome: 'chave_idempotencia', rotulo: 'Chave', tipo: 'texto', obrigatorio: true, max: 220, oculto: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  unicos: [['colaborador_id', 'chave_idempotencia']],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Um evento registado não se altera.'); return; }
      const err = fixarColaborador(ctx);
      if (err) { erros.colaborador_id = err; return; }
      if (vazio(final.colaborador_id)) { erros.colaborador_id = 'Indique a pessoa.'; return; }
      let pessoa;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (!vazio(final.acao_id)) {
        try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      }
      fixar('pessoa_nome', String(pessoa.nome ?? '')); fixar('data_hora', new Date().toISOString());
      fixar('pontos', limitarPontosEvento(Number(final.pontos ?? 0)));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um evento registado não se arquiva.'); },
  },
});
