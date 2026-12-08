import { z } from 'zod';

/**
 * Ruptura de stock (réplica de verificarRupturaOlive e da trava de movimentarEstoqueOlive do Base44), só regras puras:
 * sem agendador (decisão do dono) e sem escrita. O saldo vem do livro de movimentos; saldo desconhecido (null) nunca alerta.
 */

export const ESTADOS_ALERTA_ABERTO = ['NOVO', 'LIDO'] as const;

const produtoSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  sku: z.string().nullish(),
  estoque_minimo: z.number().nullish(),
  ambiente: z.string().default('real'),
  /** Stock disponível (físico − reservado); null = sem contagem de abertura, desconhecido. */
  disponivel: z.number().nullable(),
});
const alertaSchema = z.object({ tipo: z.string(), status: z.string(), entidade_id: z.string(), ambiente: z.string().default('real') });
export type ProdutoRuptura = z.input<typeof produtoSchema>;
export type AlertaExistente = z.input<typeof alertaSchema>;
export type NovoAlertaRuptura = { tipo: 'RUPTURA_STOCK'; titulo: string; descricao: string; gravidade: 'ALTA'; entidade: 'Produto'; entidade_id: string; status: 'NOVO'; ambiente: string };

/**
 * Só produtos com mínimo > 0 e saldo conhecido. Disponível ≤ mínimo (igual conta) cria alerta ALTA,
 * salvo se já houver um aberto (NOVO/LIDO) para o mesmo produto e ambiente. Alerta tratado/resolvido deixa criar outro.
 */
export function verificarRuptura(produtos: ProdutoRuptura[], alertas: AlertaExistente[]): NovoAlertaRuptura[] {
  const abertos = new Set(
    alertas.map((a) => alertaSchema.parse(a))
      .filter((a) => a.tipo === 'RUPTURA_STOCK' && (ESTADOS_ALERTA_ABERTO as readonly string[]).includes(a.status))
      .map((a) => `${a.entidade_id}|${a.ambiente}`),
  );
  const novos: NovoAlertaRuptura[] = [];
  for (const bruto of produtos) {
    const p = produtoSchema.parse(bruto);
    const minimo = p.estoque_minimo ?? 0;
    if (minimo <= 0 || p.disponivel === null || p.disponivel > minimo) continue;
    const chave = `${p.id}|${p.ambiente}`;
    if (abertos.has(chave)) continue;
    abertos.add(chave);
    novos.push({
      tipo: 'RUPTURA_STOCK',
      titulo: `Ruptura: ${p.nome}`,
      descricao: `Stock disponível ${p.disponivel} ≤ mínimo ${minimo} un. (SKU ${p.sku || '—'}).`,
      gravidade: 'ALTA', entidade: 'Produto', entidade_id: p.id, status: 'NOVO', ambiente: p.ambiente,
    });
  }
  return novos;
}

/** Saída/ajuste negativo/transferência de saída: só até ao disponível (físico − reservado). Saldo desconhecido não deixa sair. */
export function saidaPermitida(disponivel: number | null, quantidade: number): { ok: true } | { ok: false; motivo: string } {
  if (!(quantidade > 0)) return { ok: false, motivo: 'Quantidade inválida.' };
  if (disponivel === null) return { ok: false, motivo: 'Sem contagem de abertura: saldo desconhecido.' };
  if (disponivel < quantidade) return { ok: false, motivo: 'Saldo disponível insuficiente.' };
  return { ok: true };
}
