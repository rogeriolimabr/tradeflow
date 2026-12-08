import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

const NUM = { min: 0, max: 100000000000 } as const;

/** Totais do contrato (página Contratos do Base44): base = implantação + mensalidade × meses + serviços; IVA e retenção sobre a base, arredondados. */
export function totaisContrato(c: { valor_implantacao?: number; valor_mensal?: number; duracao_meses?: number; iva_percentagem?: number; retencao_percentagem?: number }, totalItens: number) {
  const base = (c.valor_implantacao || 0) + (c.valor_mensal || 0) * (c.duracao_meses || 0) + totalItens;
  const iva = Math.round((base * (c.iva_percentagem || 0)) / 100);
  const retencao = Math.round((base * (c.retencao_percentagem || 0)) / 100);
  return { valor_itens_kz: totalItens, valor_total_kz: base, valor_iva_kz: iva, valor_retencao_kz: retencao, valor_liquido_kz: base + iva - retencao };
}

/**
 * Contratos (réplica de Contrato / Contratos.jsx do Base44): orçamento de serviços por cliente.
 * Só o admin cria e altera (RLS do Base44: admin/misto). Totais e assinatura só do servidor.
 */
export const contratos = definirRecurso({
  nome: 'contratos',
  rotulo: 'Contratos',
  singular: 'Contrato',
  icone: 'contrato',
  campoTitulo: 'numero',
  ordemPadrao: '-criado_em',
  porEmpresa: false,
  descricao: 'Contrato com orçamento de serviços por cliente; a assinatura do cliente ativa-o.',
  campos: [
    { nome: 'numero', rotulo: 'Nº do contrato', tipo: 'texto', max: 40, lista: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'empresas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'pacote', rotulo: 'Plano', tipo: 'enum', opcoes: [op('START', 'Start', 'azul'), op('PRO', 'Pro', 'azul'), op('FULL', 'Full', 'azul'), op('PERSONALIZADO', 'Personalizado', 'cinza'), op('CONVIDADO', 'Convidado', 'cinza')], padrao: 'START', obrigatorio: true, lista: true, filtro: true },
    { nome: 'num_utilizadores', rotulo: 'Nº de utilizadores', tipo: 'inteiro', min: 0, max: 100000, padrao: 5 },
    { nome: 'valor_mensal', rotulo: 'Valor mensal (Kz)', tipo: 'inteiro', ...NUM, padrao: 0, obrigatorio: true, lista: true },
    { nome: 'valor_implantacao', rotulo: 'Implantação (Kz)', tipo: 'inteiro', ...NUM, padrao: 0 },
    { nome: 'duracao_meses', rotulo: 'Duração (meses)', tipo: 'inteiro', min: 1, max: 120, padrao: 12 },
    { nome: 'gratis_dias', rotulo: 'Dias grátis (0-90)', tipo: 'inteiro', min: 0, max: 90, padrao: 0 },
    { nome: 'desconto_percentagem', rotulo: 'Desconto (%)', tipo: 'inteiro', min: 0, max: 100, padrao: 0 },
    { nome: 'valor_mensal_com_desconto', rotulo: 'Mensal com desconto (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0 },
    { nome: 'iva_percentagem', rotulo: 'IVA (%)', tipo: 'inteiro', min: 0, max: 100, padrao: 14 },
    { nome: 'retencao_percentagem', rotulo: 'Retenção na fonte (%)', tipo: 'inteiro', min: 0, max: 100, padrao: 0 },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', lista: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data', lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('RASCUNHO', 'Rascunho', 'cinza'), op('PENDENTE_PAGAMENTO', 'Pendente de pagamento', 'amarelo'), op('ATIVO', 'Ativo', 'verde'), op('SUSPENSO', 'Suspenso', 'amarelo'), op('ENCERRADO', 'Encerrado', 'vermelho'), op('CONVIDADO', 'Convidado', 'azul')], padrao: 'RASCUNHO', lista: true, filtro: true },
    { nome: 'valor_itens_kz', rotulo: 'Total dos serviços (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, secao: 'Totais' },
    { nome: 'valor_total_kz', rotulo: 'Total do contrato (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, lista: true, secao: 'Totais' },
    { nome: 'valor_iva_kz', rotulo: 'IVA (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, secao: 'Totais' },
    { nome: 'valor_retencao_kz', rotulo: 'Retenção (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, secao: 'Totais' },
    { nome: 'valor_liquido_kz', rotulo: 'Líquido a receber (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, secao: 'Totais' },
    { nome: 'clausulas', rotulo: 'Cláusulas', tipo: 'textoLongo', secao: 'Cláusulas' },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'texto', max: 1000 },
    { nome: 'assinatura_cliente_url', rotulo: 'Assinatura do cliente', tipo: 'imagem', secao: 'Assinatura' },
    { nome: 'assinado_em', rotulo: 'Assinado em', tipo: 'dataHora', somenteLeitura: true, secao: 'Assinatura' },
    { nome: 'assinado_por', rotulo: 'Assinado por', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Assinatura' },
  ],
  unicos: [['numero']],
  unicosGlobais: true,
  distribuicoes: [{ titulo: 'Contratos por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const set = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      // Número gerado quando vazio (CTR-nnnnnn, como a página); depois não muda.
      if (atual?.numero) set('numero', String(atual.numero));
      else if (vazio(final.numero)) set('numero', `CTR-${String(Date.now()).slice(-6)}`);
      if (atual && 'cliente_id' in valores && valores.cliente_id !== atual.cliente_id) erros.cliente_id = 'O cliente do contrato não muda; crie outro contrato.';
      const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('empresas', String(final.cliente_id));
      set('cliente_nome', String(cliente?.nome ?? ''));
      const inicio = String(final.data_inicio ?? ''); const fim = String(final.data_fim ?? '');
      if (inicio && fim && fim < inicio) erros.data_fim = 'O fim não pode ser antes do início.';
      // Assinatura: só com o contrato já guardado; carimba quando e quem e ativa o contrato (a página "Assinar e liberar serviços").
      if (atual) {
        const nova = !vazio(final.assinatura_cliente_url) && vazio(atual.assinatura_cliente_url);
        if (nova) { set('status', 'ATIVO'); set('assinado_em', new Date().toISOString()); set('assinado_por', String(cliente?.nome ?? '')); }
        else { set('assinado_em', (atual.assinado_em as string | null) ?? null); set('assinado_por', (atual.assinado_por as string | null) ?? null); }
      } else if (!vazio(final.assinatura_cliente_url)) erros.assinatura_cliente_url = 'Guarde o contrato antes de assinar.';
      else { set('assinado_em', null); set('assinado_por', null); }
      // Totais só do servidor, a partir dos serviços do contrato.
      const itens = atual ? servicos.registros.filtrar(usuario, 'contrato_itens', { contrato_id: atual.id }) : [];
      const soma = itens.reduce((s, it) => s + (Number(it.valor_total) || 0), 0);
      for (const [k, v] of Object.entries(totaisContrato({ valor_implantacao: Number(final.valor_implantacao) || 0, valor_mensal: Number(final.valor_mensal) || 0, duracao_meses: Number(final.duracao_meses) || 0, iva_percentagem: Number(final.iva_percentagem) || 0, retencao_percentagem: Number(final.retencao_percentagem) || 0 }, soma))) set(k, v);
      set('valor_mensal_com_desconto', Math.round((Number(final.valor_mensal) || 0) * (1 - (Number(final.desconto_percentagem) || 0) / 100)));
    },
  },
});

/** Serviços do contrato (itens): valor_total = valor × quantidade; o contrato refaz os totais a cada alteração. */
export const contratoItens = definirRecurso({
  nome: 'contrato_itens',
  rotulo: 'Serviços do contrato',
  singular: 'Serviço do contrato',
  icone: 'contrato',
  campoTitulo: 'descricao',
  ordemPadrao: 'criado_em',
  porEmpresa: false,
  descricao: 'Serviços orçamentados num contrato, com quantidade e valor.',
  campos: [
    { nome: 'contrato_id', rotulo: 'Contrato', tipo: 'ref', ref: 'contratos', obrigatorio: true, filtro: true },
    { nome: 'servico_id', rotulo: 'Serviço do catálogo', tipo: 'texto', max: 64 },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 300, obrigatorio: true, lista: true },
    { nome: 'modulo', rotulo: 'Módulo', tipo: 'texto', max: 80 },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'inteiro', min: 1, max: 100000, padrao: 1, lista: true },
    { nome: 'valor', rotulo: 'Valor unitário (Kz)', tipo: 'inteiro', ...NUM, padrao: 0, lista: true },
    { nome: 'valor_total', rotulo: 'Valor total (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'chave_unica', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 400, oculto: true },
  ],
  unicos: [['chave_unica']],
  unicosGlobais: true,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos } = ctx;
      if (atual && 'contrato_id' in valores && valores.contrato_id !== atual.contrato_id) erros.contrato_id = 'O contrato do serviço não muda.';
      const c = vazio(final.contrato_id) ? null : servicos.store.obter('contratos', String(final.contrato_id));
      if (!c) erros.contrato_id = erros.contrato_id ?? 'Contrato inexistente.';
      else if (c.status === 'ENCERRADO') erros.contrato_id = 'Contrato encerrado não aceita alterações aos serviços.';
      // Um serviço só entra uma vez por contrato (a página descarta repetidos ao assinar).
      const chave = `${final.contrato_id}|${String(vazio(final.servico_id) ? `${final.modulo ?? ''}:${final.descricao ?? ''}` : final.servico_id).trim().toLowerCase()}`;
      valores.chave_unica = chave; final.chave_unica = chave;
      const total = (Number(final.valor) || 0) * (Number(final.quantidade) || 1);
      valores.valor_total = total; final.valor_total = total;
    },
    depois(ctx) {
      const id = String(ctx.registro.contrato_id ?? '');
      if (id && ['criar', 'editar', 'arquivar', 'restaurar', 'excluir'].includes(ctx.acao)) ctx.servicos.registros.atualizar(ctx.usuario, 'contratos', id, {}, { porServico: true });
    },
  },
});
