import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroConcluirTarefa, erroTextoTarefa, origemDaTarefa } from '../tarefas-diarias.ts';

const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('FEITO', 'Feita', 'verde')];
const ORIGENS = [op('MANUAL', 'Própria', 'cinza'), op('ATRIBUIDA', 'Atribuída', 'azul'), op('PEDIDO_DONO', 'Pedido do dono', 'laranja')];
const SO_SERVIDOR = ['status', 'concluida_em', 'criado_por_id', 'criado_por_nome', 'colaborador_nome'];

/**
 * Tarefas do dia (réplica de TarefaDiariaCampo / gerirTarefasDiariasCampo do Base44): a promotora anota as suas (origem MANUAL) e a supervisão
 * atribui às pessoas da equipa. Quem criou e o nome vêm do servidor; o estado só muda pela ação `concluir`, que fixa a hora. Cada pessoa vê as suas.
 */
export const tarefasDiariasCampo = definirRecurso({
  nome: 'tarefas_diarias_campo',
  rotulo: 'Tarefas do dia',
  singular: 'Tarefa do dia',
  icone: 'lista',
  campoTitulo: 'tarefa',
  ordemPadrao: '-data',
  descricao: 'Tarefas diárias da equipa de campo, próprias ou atribuídas pela supervisão.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'tarefa', rotulo: 'Tarefa', tipo: 'texto', max: 500, obrigatorio: true, lista: true, busca: true },
    { nome: 'prova', rotulo: 'Prova esperada', tipo: 'texto', max: 300 },
    { nome: 'prazo', rotulo: 'Prazo (hora)', tipo: 'texto', max: 20 },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'concluida_em', rotulo: 'Concluída em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: ORIGENS, padrao: 'MANUAL', lista: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'criado_por_id', rotulo: 'Criada por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'criado_por_nome', rotulo: 'Criada por', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  escopo: (r, c) => escopoDoColaborador(r, c) || (!!c.usuario.id && r.criado_por_id === c.usuario.id),
  distribuicoes: [{ titulo: 'Tarefas por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      const e = erroTextoTarefa(vazio(final.tarefa) ? null : String(final.tarefa));
      if (e) erros.tarefa = e;
      if (atual) { // o estado, a hora e o autor não se mexem à mão; o dono, a origem e a pessoa também não
        for (const k of [...SO_SERVIDOR, 'colaborador_id', 'origem']) fixar(k, (atual[k] as string | null | undefined) ?? null);
        if (Object.keys(erros).length) return;
        fixar('tarefa', String(final.tarefa).trim());
        return;
      }
      const pedida = vazio(final.colaborador_id) ? null : String(final.colaborador_id);
      const err = fixarColaborador(ctx);
      if (err) { erros.colaborador_id = err; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (!vazio(final.acao_id)) {
        try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      }
      if (Object.keys(erros).length) return;
      const paraOutra = !!pedida && !!usuario.colaborador_id && pedida !== usuario.colaborador_id || (!!pedida && !usuario.colaborador_id);
      fixar('origem', origemDaTarefa({ veEquipa: veEquipa(pode), pedida: vazio(valores.origem) ? null : String(valores.origem), paraOutraPessoa: paraOutra }));
      fixar('tarefa', String(final.tarefa).trim());
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('status', 'PENDENTE'); fixar('colaborador_nome', String(pessoa.nome ?? ''));
      fixar('criado_por_id', usuario.id ?? null); fixar('criado_por_nome', usuario.nome ?? null);
      if (vazio(final.data)) fixar('data', dataDeLuanda());
    },
  },
  acoes: [
    ((): DefAcao => ({
      chave: 'concluir', rotulo: 'Marcar como feita', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'PENDENTE',
      executar: ({ registro, usuario, servicos, falhar }) => {
        const e = erroConcluirTarefa(String(registro.status ?? ''));
        if (e) falhar(e.status, e.erro);
        return servicos.registros.atualizar(usuario, 'tarefas_diarias_campo', String(registro.id), {}, { porServico: true, definir: { status: 'FEITO', concluida_em: new Date().toISOString() } });
      },
    }))(),
  ],
});
