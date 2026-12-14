import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroDecidirSolicitacao, errosSolicitacao } from '../solicitacoes-material.ts';

const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('APROVADO', 'Aprovado', 'azul'), op('REJEITADO', 'Rejeitado', 'vermelho'), op('ATENDIDO', 'Atendido', 'verde')];
const SO_SERVIDOR = ['status', 'decidido_por_nome', 'decidido_em', 'observacoes_decisao', 'acao_nome', 'ponto', 'colaborador_nome'];

/**
 * Pedido de material da promotora (réplica de SolicitacaoMaterial / gerirMateriaisCampo do Base44): material, quantidade e motivo, para uma ação
 * (e, se quiser, um ponto dela). Nasce PENDENTE em nome da própria promotora; só a supervisão aprova, rejeita ou marca como atendido (ações),
 * com quem e quando registados. A promotora só ajusta o pedido enquanto está pendente.
 */
export const solicitacoesMaterial = definirRecurso({
  nome: 'solicitacoes_material',
  rotulo: 'Pedidos de material',
  singular: 'Pedido de material',
  icone: 'caixa',
  campoTitulo: 'material_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de material das promotoras, a aprovar pela supervisão.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ponto_id', rotulo: 'Ponto', tipo: 'ref', ref: 'pontos_acao', filtro: true },
    { nome: 'ponto', rotulo: 'Nome do ponto', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'material_nome', rotulo: 'Material', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', padrao: 1, lista: true },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'texto', max: 20, padrao: 'un' },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'textoLongo' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'decidido_por_nome', rotulo: 'Decidido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'decidido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'observacoes_decisao', rotulo: 'Observações da decisão', tipo: 'texto', max: 500, somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // só o conteúdo do pedido muda, e só pendente; o resto muda pelas ações
        for (const k of [...SO_SERVIDOR, 'acao_id', 'ponto_id', 'colaborador_id', 'data']) fixar(k, (atual[k] as string | number | null | undefined) ?? null);
        if (atual.status !== 'PENDENTE' && !veEquipa(pode)) { erros.status = 'O pedido já foi decidido.'; return; }
      }
      const quantidade = vazio(final.quantidade) ? null : Number(final.quantidade);
      Object.assign(erros, errosSolicitacao({ material: vazio(final.material_nome) ? null : String(final.material_nome), quantidade, motivo: vazio(final.motivo) ? null : String(final.motivo) }));
      if (Object.keys(erros).length) return;
      fixar('material_nome', String(final.material_nome).trim());
      fixar('unidade', vazio(final.unidade) ? 'un' : String(final.unidade).trim());
      if (atual) return;
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let pessoa = null; let acao = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let ponto: string | null = null;
      if (!vazio(final.ponto_id)) {
        let p = null;
        try { p = servicos.registros.obterNoEscopo(usuario, 'pontos_acao', String(final.ponto_id)); } catch { p = null; }
        if (!p || p.acao_id !== final.acao_id) { erros.ponto_id = 'Ponto inexistente nesta ação.'; return; }
        ponto = String(p.nome ?? '');
      }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('status', 'PENDENTE'); fixar('acao_nome', String(acao.nome ?? '')); fixar('ponto', ponto); fixar('colaborador_nome', String(pessoa.nome ?? ''));
      if (vazio(final.data)) fixar('data', dataDeLuanda());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pedido de material não se arquiva.'); },
  },
  acoes: (['APROVADO', 'REJEITADO', 'ATENDIDO'] as const).map((para): DefAcao => ({
    chave: para === 'APROVADO' ? 'aprovar' : para === 'REJEITADO' ? 'rejeitar' : 'atender',
    rotulo: para === 'APROVADO' ? 'Aprovar' : para === 'REJEITADO' ? 'Rejeitar' : 'Marcar como atendido', icone: 'acao', permissao: 'editar',
    tom: para === 'REJEITADO' ? 'perigo' : undefined,
    visivel: (r) => (para === 'ATENDIDO' ? r.status === 'APROVADO' : r.status === 'PENDENTE'),
    executar: ({ registro, usuario, servicos, pode, falhar }) => {
      const e = erroDecidirSolicitacao({ veEquipa: veEquipa(pode), estado: String(registro.status ?? ''), para });
      if (e) falhar(e.status, e.erro);
      return servicos.registros.atualizar(usuario, 'solicitacoes_material', String(registro.id), {}, { porServico: true, definir: { status: para, decidido_por_nome: usuario.nome, decidido_em: new Date().toISOString() } });
    },
  })),
});
