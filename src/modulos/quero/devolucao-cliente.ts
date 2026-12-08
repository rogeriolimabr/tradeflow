import { z } from 'zod';

/**
 * Devolução de cliente (réplica de entregaOlive 'registar_devolucao_cliente' e de ReceberDevolucaoCliente.jsx; regras de
 * oliveRececao.ts). Mercadoria entregue e aceite que regressa ao armazém. Só regras puras, sem escrita: só o conforme repõe
 * stock; danificada exige quarentena (ainda sem suporte, recusada); limite = entregue menos o que já regressou; reenvio
 * com o mesmo pedido de operação não repete (chave DEVCLI:<request_id>); venda anulada não tem efeito financeiro.
 */

export const PERFIS_RECEBEDOR_DEVOLUCAO = ['ADMIN', 'GESTOR', 'SUPERVISOR', 'ARMAZEM'] as const;

export const linhaDevolucaoSchema = z.object({
  produto_id: z.string().min(1),
  quantidade: z.number().positive(),
  condicao: z.enum(['CONFORME', 'DANIFICADA', 'NAO_CONFERIDA']),
});
export const devolucaoClienteSchema = z.object({
  pedido_id: z.string().min(1),
  itens: z.array(linhaDevolucaoSchema).min(1),
  motivo: z.string(),
  recebedor_user_id: z.string().min(1),
  request_id: z.string().min(1),
});
export type DevolucaoCliente = z.input<typeof devolucaoClienteSchema>;

export type Resultado<T> = { ok: true; valor: T } | { ok: false; codigo: number; erro: string };
const falha = (codigo: number, erro: string): { ok: false; codigo: number; erro: string } => ({ ok: false, codigo, erro });

export type EntregaResumo = { status: string; itens_entregues: { produto_id: string; quantidade: number }[] };

/** Entregue ao cliente por produto: só entregas ENTREGUE ou ENCERRADA contam. */
export function entreguePorProduto(entregas: EntregaResumo[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of entregas) {
    if (!['ENTREGUE', 'ENCERRADA'].includes(e.status)) continue;
    for (const i of e.itens_entregues) m.set(i.produto_id, (m.get(i.produto_id) ?? 0) + Number(i.quantidade || 0));
  }
  return m;
}

export type EstadoDevolucao = {
  pedido_status: string;
  venda_anulada: boolean;
  entregue: Map<string, number>;
  ja_devolvido: Map<string, number>;
  /** Pedidos de operação já registados (idempotência). */
  request_ids_registados: string[];
  recebedor_perfil: string | null;
  recebedor_ativo: boolean;
};

export type PlanoDevolucao = {
  chave: string;
  repetida: boolean;
  /** Movimentos de stock (DEVOLUCAO) só do conforme. */
  movimentos: { produto_id: string; quantidade: number }[];
  total_recebido: number;
  efeito_financeiro: boolean;
};

export function planearDevolucaoCliente(entrada: DevolucaoCliente, estado: EstadoDevolucao): Resultado<PlanoDevolucao> {
  const p = devolucaoClienteSchema.safeParse(entrada);
  if (!p.success) return falha(400, 'dados da devolução inválidos');
  const d = p.data;
  const chave = `DEVCLI:${d.request_id}`;
  if (estado.request_ids_registados.includes(d.request_id)) {
    return { ok: true, valor: { chave, repetida: true, movimentos: [], total_recebido: 0, efeito_financeiro: false } };
  }
  if (d.motivo.trim().length < 5) return falha(400, 'indique um motivo com pelo menos 5 caracteres');
  if (!estado.recebedor_ativo || !estado.recebedor_perfil || !(PERFIS_RECEBEDOR_DEVOLUCAO as readonly string[]).includes(estado.recebedor_perfil)) {
    return falha(403, 'o responsável pela receção tem de ser um utilizador ativo autorizado');
  }
  if (!['ENTREGUE', 'CONFIRMADO', 'ENCERRADO'].includes(estado.pedido_status)) return falha(409, 'só há devolução de mercadoria já entregue');
  const pedido = new Map<string, number>();
  for (const l of d.itens) {
    if (l.condicao !== 'CONFORME') return falha(422, 'mercadoria danificada ou não conferida exige quarentena, ainda sem suporte');
    pedido.set(l.produto_id, (pedido.get(l.produto_id) ?? 0) + l.quantidade);
  }
  const movimentos: { produto_id: string; quantidade: number }[] = [];
  for (const [produto, q] of pedido) {
    const limite = (estado.entregue.get(produto) ?? 0) - (estado.ja_devolvido.get(produto) ?? 0);
    if (q > Math.max(0, limite)) return falha(409, 'quantidade acima do entregue ao cliente menos o que já regressou');
    movimentos.push({ produto_id: produto, quantidade: q });
  }
  const total = movimentos.reduce((a, m) => a + m.quantidade, 0);
  return { ok: true, valor: { chave, repetida: false, movimentos, total_recebido: total, efeito_financeiro: !estado.venda_anulada } };
}

export type AbateVenda = { calculado: number; abatido: number; aviso: string | null };

/**
 * Valor a abater à venda por uma devolução recebida (réplica do abate de registar_devolucao_cliente): o valor das
 * unidades pelo preço efetivo histórico da linha do pedido (total da linha após desconto ÷ quantidade da linha), limitado
 * ao saldo reconhecido ainda de pé da venda (nunca o torna negativo). Kz inteiros. Sem venda confirmada não há abate.
 */
export function abaterDevolucaoNaVenda(
  entrada: { quantidade: number; valor_linha: number; quantidade_linha: number; saldo_venda: number | null; venda_cancelada: boolean },
): AbateVenda {
  if (entrada.saldo_venda === null) {
    return { calculado: 0, abatido: 0, aviso: entrada.venda_cancelada ? 'Venda cancelada: a receção repõe stock e não tem efeito financeiro.' : 'Pedido sem venda reconhecida: a receção repõe stock e não há valor a abater.' };
  }
  const unitario = entrada.quantidade_linha > 0 ? entrada.valor_linha / entrada.quantidade_linha : 0;
  const calculado = Math.round(entrada.quantidade * unitario);
  const dedutivel = Math.max(0, Math.round(entrada.saldo_venda));
  const abatido = Math.min(calculado, dedutivel);
  if (dedutivel === 0) return { calculado, abatido: 0, aviso: 'Sem valor a abater: a venda já não tem saldo reconhecido.' };
  if (abatido < calculado) return { calculado, abatido, aviso: 'O abate foi limitado ao saldo reconhecido ainda disponível da venda.' };
  return { calculado, abatido, aviso: null };
}
