import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/permissoes.ts';

const RECURSO = 'metas_mensais';
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Mês anterior a um AAAA-MM (aritmética pura, sem fuso: a função do Base44 usava toISOString e podia errar o mês). */
export function mesAnterior(mes: string): string {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

/** Progresso da meta (página MetaMensuais): meta = faturamento ou, se 0, vendas; % limitado a 100; cor por faixa. */
export function progressoMeta(meta: { meta_faturamento?: number; meta_vendas?: number }, realizado: number): { alvo: number; pct: number; faixa: 'verde' | 'amarelo' | 'vermelho' | null } {
  const alvo = meta.meta_faturamento || meta.meta_vendas || 0;
  if (alvo <= 0) return { alvo, pct: 0, faixa: null };
  const pct = Math.min(100, Math.round((realizado / alvo) * 100));
  return { alvo, pct, faixa: pct >= 100 ? 'verde' : pct >= 50 ? 'amarelo' : 'vermelho' };
}

/** Sugestão de metas (função sugerirMetasDinamicas): +10 % sobre o mês anterior; clientes = ativos. */
export function sugerirMetas(mes: string, base: { receita: number; checks: number; missoes: number; clientesAtivos: number }) {
  const fator = 1.1;
  return {
    mes_alvo: mes,
    mes_referencia: mesAnterior(mes),
    meta_faturamento: Math.round(base.receita * fator),
    meta_checks: Math.round((base.checks + base.missoes) * fator),
    meta_clientes: base.clientesAtivos,
  };
}

const NUM = { min: 0, max: 100000000000 } as const;

/**
 * Metas mensais (réplica de MetaFinanceira / MetaMensuais do Base44): uma meta geral por mês
 * e, opcionalmente, uma por cliente e mês. Só a gestão as vê e altera.
 */
export const metasMensais = definirRecurso({
  nome: RECURSO,
  rotulo: 'Metas mensais',
  singular: 'Meta mensal',
  icone: 'alvo',
  campoTitulo: 'mes',
  ordemPadrao: '-mes',
  descricao: 'Metas de faturamento, vendas, clientes, contratos e checks por mês, gerais ou por cliente.',
  campos: [
    { nome: 'mes', rotulo: 'Mês (AAAA-MM)', tipo: 'texto', obrigatorio: true, max: 7, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente (vazio = meta geral)', tipo: 'ref', ref: 'empresas', lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'meta_faturamento', rotulo: 'Meta de faturamento (Kz)', tipo: 'inteiro', ...NUM, padrao: 0, lista: true },
    { nome: 'meta_vendas', rotulo: 'Meta de vendas (Kz)', tipo: 'inteiro', ...NUM, padrao: 0 },
    { nome: 'meta_clientes', rotulo: 'Meta de clientes', tipo: 'inteiro', ...NUM, padrao: 0 },
    { nome: 'meta_contratos', rotulo: 'Meta de contratos', tipo: 'inteiro', ...NUM, padrao: 0 },
    { nome: 'meta_checks', rotulo: 'Meta de checks diários', tipo: 'inteiro', ...NUM, padrao: 0 },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'texto', max: 500 },
    { nome: 'chave_unica', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 80 },
  ],
  unicos: [['chave_unica']],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, usuario, servicos } = ctx;
      if (!MES.test(String(final.mes ?? ''))) erros.mes = 'Use o formato AAAA-MM (mês de 01 a 12).';
      // Mês e cliente identificam a meta; não mudam depois de criada (a página edita a existente).
      if (atual) {
        for (const k of ['mes', 'cliente_id'] as const) {
          if (k in valores && (valores[k] ?? '') !== (atual[k] ?? '')) erros[k] = 'Mês e cliente não mudam; crie outra meta.';
        }
        valores.mes = atual.mes; final.mes = atual.mes;
        valores.cliente_id = atual.cliente_id; final.cliente_id = atual.cliente_id;
      }
      // Fora do admin, o cliente da meta só pode ser a própria empresa (um cliente nunca vê nem mexe noutro).
      if (!vazio(final.cliente_id) && !ehAdmin(usuario) && final.cliente_id !== usuario.empresa_id) erros.cliente_id = 'Só pode definir metas da sua própria empresa.';
      // Uma meta geral por mês e uma por cliente e mês.
      const chave = `${final.mes}|${vazio(final.cliente_id) ? 'GERAL' : final.cliente_id}`;
      valores.chave_unica = chave; final.chave_unica = chave;
      // O nome do cliente vem do cadastro, não do formulário.
      const nome = vazio(final.cliente_id) ? 'Meta Geral' : String(servicos.store.obter('empresas', String(final.cliente_id))?.nome ?? '');
      valores.cliente_nome = nome; final.cliente_nome = nome;
    },
  },
});
