import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, veEquipa } from '../regras.js';

const MODULOS = [op('CHECKIN', 'Check-in', 'azul'), op('VENDA', 'Venda', 'verde'), op('PRECO', 'Preço', 'roxo'), op('PESQUISA', 'Pesquisa', 'roxo')];
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('CONFIRMADA', 'Confirmada', 'verde'), op('CORRIGIDA', 'Corrigida', 'vermelho')];
const ACOES = [op('ATRIBUIR_LOJA_PESSOA', 'Atribuir a loja à pessoa', 'verde'), op('MANTER_SEM_ATRIBUICAO', 'Manter sem atribuição', 'cinza'), op('CORRIGIR_REGISTO', 'Corrigir o registo', 'vermelho')];
const FIXOS = ['loja_nao_listada', 'colaborador_id', 'loja_id', 'loja_nome', 'modulo', 'registro_id', 'data'];

/**
 * Fila de atribuições a confirmar (réplica de AtribuicaoConfirmar do Base44): nasce sozinha quando a pessoa regista
 * numa loja fora do seu histórico (o registo não é bloqueado). Só a equipa decide; a decisão é única e carimbada.
 */
export const atribuicoesConfirmar = definirRecurso({
  nome: 'atribuicoes_confirmar',
  rotulo: 'Atribuições a confirmar',
  singular: 'Atribuição a confirmar',
  icone: 'checklist',
  campoTitulo: 'loja_nome',
  ordemPadrao: '-data',
  descricao: 'Lojas escolhidas fora do histórico habitual da pessoa. A equipa confirma, mantém ou manda corrigir o registo.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'loja_nome', rotulo: 'Loja escolhida', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'loja_nao_listada', rotulo: 'Pedido de cadastro de loja', tipo: 'booleano', somenteLeitura: true, filtro: true, ajuda: 'A loja indicada não está cadastrada: rever o cadastro antes de atribuir.' },
    { nome: 'modulo', rotulo: 'Módulo', tipo: 'enum', opcoes: MODULOS, somenteLeitura: true, padrao: 'CHECKIN', lista: true, filtro: true },
    { nome: 'registro_id', rotulo: 'Registo ligado', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, somenteLeitura: true, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'acao_tomada', rotulo: 'Decisão', tipo: 'enum', opcoes: ACOES, lista: true, filtro: true, ajuda: 'Decide uma só vez. Atribuir exige uma loja já cadastrada.' },
    { nome: 'confirmado_por', rotulo: 'Decidido por', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'confirmado_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'nota', rotulo: 'Nota', tipo: 'texto', max: 500 },
  ],
  unicos: [['modulo', 'registro_id']],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Atribuições por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_confirmar', rotulo: 'Atribuições por confirmar', teste: (r) => r.status === 'PENDENTE' }],
  regras: {
    antesDeGravar({ servicos, usuario, atual, valores, final, erros, pode }) {
      if (!atual) { // só o servidor cria (a ficha do check); nasce sempre pendente
        valores.status = 'PENDENTE'; final.status = 'PENDENTE';
        for (const k of ['acao_tomada', 'confirmado_por', 'confirmado_em']) { valores[k] = null; final[k] = null; }
        return;
      }
      for (const k of FIXOS) { valores[k] = atual[k] ?? null; final[k] = valores[k]; }
      if (!veEquipa(pode)) { erros.acao_tomada = 'Só a equipa de supervisão decide.'; return; }
      if (atual.status !== 'PENDENTE') { // decisão única: nada se altera
        const quis = valores.acao_tomada;
        for (const k of ['status', 'acao_tomada', 'confirmado_por', 'confirmado_em', 'nota']) { valores[k] = atual[k] ?? null; final[k] = valores[k]; }
        if (!vazio(quis) && quis !== atual.acao_tomada) erros.acao_tomada = 'Esta atribuição já foi decidida.';
        return;
      }
      const decisao = valores.acao_tomada;
      if (vazio(decisao)) { for (const k of ['status', 'acao_tomada', 'confirmado_por', 'confirmado_em']) { valores[k] = atual[k] ?? null; final[k] = valores[k]; } return; }
      if (decisao === 'ATRIBUIR_LOJA_PESSOA' && (vazio(atual.loja_id))) erros.acao_tomada = 'Confirme primeiro o cadastro da loja indicada; não se cria uma loja duplicada.';
      if (decisao === 'ATRIBUIR_LOJA_PESSOA' && !erros.acao_tomada) { // réplica: «Loja não activa nesta empresa»
        let loja: ReturnType<typeof servicos.registros.obterNoEscopo> | null = null;
        try { loja = servicos.registros.obterNoEscopo(usuario, 'lojas', String(atual.loja_id)); } catch { loja = null; }
        if (!loja || loja.status !== 'ATIVA') erros.acao_tomada = 'Loja não ativa nesta empresa.';
      }
      if (erros.acao_tomada) return;
      const agora = new Date().toISOString();
      const estado = decisao === 'CORRIGIR_REGISTO' ? 'CORRIGIDA' : 'CONFIRMADA';
      Object.assign(valores, { status: estado, confirmado_por: usuario.id, confirmado_em: agora });
      Object.assign(final, valores);
    },
    // Atribuir: a loja passa a ser da pessoa.
    depois(ctx) {
      if (ctx.acao !== 'editar' || ctx.atual?.status !== 'PENDENTE' || ctx.registro.acao_tomada !== 'ATRIBUIR_LOJA_PESSOA') return;
      ctx.servicos.registros.atualizar(ctx.usuario, 'lojas', String(ctx.registro.loja_id), { promotor_id: ctx.registro.colaborador_id }, { porServico: true });
    },
  },
});
