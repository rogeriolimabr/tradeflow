import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { escopoDoColaborador, veEquipa } from '../regras.js';
import { defDoSelo, erroDecidirSelo, estadoInicialSelo } from '../selos.ts';

const SO_SERVIDOR = ['selo_nome', 'acao_nome', 'referencia_nome', 'pontos', 'estado', 'conquistado_em', 'decidido_por_nome', 'decidido_em'];

/**
 * Selo de conquista do campo (réplica de SeloConquistaCampo): código + escopo (promotor/loja) + referência + ação + dia são únicos.
 * Nome, pontos e estado vêm da definição do selo no servidor (CONQUISTA nasce PENDENTE, os outros APROVADO). Só a supervisão cria e decide;
 * uma conquista pendente aprova-se ou recusa-se uma só vez; um selo registado não se altera nem se arquiva.
 */
export const selosConquistaCampo = definirRecurso({
  nome: 'selos_conquista_campo',
  rotulo: 'Selos de conquista',
  singular: 'Selo de conquista',
  icone: 'lista',
  campoTitulo: 'selo_nome',
  ordemPadrao: '-periodo_key',
  descricao: 'Selos ganhos por promotoras e lojas, por dia, com a prova.',
  campos: [
    { nome: 'selo_codigo', rotulo: 'Código do selo', tipo: 'texto', obrigatorio: true, max: 40, filtro: true },
    { nome: 'selo_nome', rotulo: 'Selo', tipo: 'texto', max: 80, somenteLeitura: true, lista: true, busca: true },
    { nome: 'escopo', rotulo: 'Escopo', tipo: 'enum', opcoes: [op('PROMOTOR', 'Promotor', 'azul'), op('LOJA', 'Loja', 'verde')], obrigatorio: true, lista: true, filtro: true },
    { nome: 'referencia_id', rotulo: 'Quem ganhou (id)', tipo: 'texto', obrigatorio: true, max: 120 },
    { nome: 'referencia_nome', rotulo: 'Quem ganhou', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'periodo_key', rotulo: 'Dia', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'pontos', rotulo: 'Pontos', tipo: 'numero', padrao: 0, somenteLeitura: true, lista: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('APROVADO', 'Aprovado', 'verde'), op('PENDENTE', 'Pendente', 'amarelo'), op('RECUSADO', 'Recusado', 'vermelho')], padrao: 'APROVADO', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'prova_url', rotulo: 'Prova', tipo: 'texto', max: 500 },
    { nome: 'prova_loja', rotulo: 'Loja da prova', tipo: 'texto', max: 200 },
    { nome: 'prova_descricao', rotulo: 'Critério', tipo: 'texto', max: 300 },
    { nome: 'conquistado_em', rotulo: 'Conquistado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'decidido_por_nome', rotulo: 'Decidido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'decidido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
  ],
  unicos: [['selo_codigo', 'escopo', 'referencia_id', 'acao_id', 'periodo_key']],
  escopo: escopoDoColaborador,
  pendencias: [{ chave: 'pendentes', rotulo: 'Conquistas por decidir', teste: (r) => r.estado === 'PENDENTE' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        // Só as ações aprovar/recusar mexem (pelo servidor); qualquer valor diferente vindo do pedido é recusado.
        if (Object.keys(valores).some((k) => valores[k] !== atual[k])) falhar(422, 'Um selo registado não se altera.');
        return;
      }
      if (!veEquipa(pode)) { falhar(403, 'Só a supervisão regista selos.'); return; }
      const def = defDoSelo(String(final.selo_codigo ?? ''), String(final.escopo ?? ''));
      if (!def) { erros.selo_codigo = 'Selo desconhecido para este escopo.'; return; }
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('selo_nome', def.nome); fixar('pontos', def.pontos); fixar('estado', estadoInicialSelo(def.codigo));
      fixar('acao_nome', String(acao.nome ?? '')); fixar('conquistado_em', new Date().toISOString());
      if (!final.referencia_nome) fixar('referencia_nome', String(final.referencia_id));
      if (!final.prova_descricao) fixar('prova_descricao', def.criterio);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um selo registado não se arquiva.'); },
  },
  acoes: (['APROVADO', 'RECUSADO'] as const).map((para): DefAcao => ({
    chave: para === 'APROVADO' ? 'aprovar' : 'recusar',
    rotulo: para === 'APROVADO' ? 'Aprovar conquista' : 'Recusar conquista', icone: 'acao', permissao: 'editar',
    tom: para === 'RECUSADO' ? 'perigo' : undefined,
    visivel: (r) => r.estado === 'PENDENTE',
    executar: ({ registro, usuario, servicos, pode, falhar }) => {
      const e = erroDecidirSelo({ veEquipa: veEquipa(pode), estado: String(registro.estado ?? '') });
      if (e) falhar(e.status, e.erro);
      return servicos.registros.atualizar(usuario, 'selos_conquista_campo', String(registro.id), {}, { porServico: true, definir: { estado: para, decidido_por_nome: usuario.nome, decidido_em: new Date().toISOString() } });
    },
  })),
});
