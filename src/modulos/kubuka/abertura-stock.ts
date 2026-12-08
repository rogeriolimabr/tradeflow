import { z } from 'zod';

/**
 * Abertura de stock (réplica de oliveAbertura.ts do Base44), só regras puras: sem escrita e sem agendador.
 * A abertura escreve só o saldo de abertura do produto (nunca cria movimento); o mesmo lote nunca conta duas vezes.
 */

export type ResultadoRegra<T> = { ok: true; valor: T } | { ok: false; estado: 400 | 403 | 404 | 409; motivo: string };

const ID_LOTE = /^ABERT-[A-Za-z0-9.-]{4,60}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ARMAZEM = /^[A-Z0-9-]{2,20}$/;

const linhaSchema = z.object({ sku: z.string(), quantidade: z.number() });
const loteSchema = z.object({
  lote_id: z.string(),
  is_teste: z.boolean(),
  conta_contratante_id: z.string(),
  data_referencia: z.string(),
  armazem_ref: z.string(),
  total_un: z.number(),
  linhas: z.array(linhaSchema),
});
export type LoteAbertura = z.input<typeof loteSchema>;

export type ContaAbertura = { status: string; is_teste?: boolean | null };
export type ProdutoAbertura = { id: string; sku: string; nome?: string; saldo_abertura_un?: number | null };
export type MovimentoAbertura = { data_hora?: string | null };
export type LinhaPlano = { produto_id: string; sku: string; nome: string; antes: number; depois: number };

function falha(estado: 400 | 403 | 404 | 409, motivo: string): { ok: false; estado: 400 | 403 | 404 | 409; motivo: string } {
  return { ok: false, estado, motivo };
}

/** Forma do lote (sem base): id, ambiente, conta, data (não futura), armazém, 1–50 linhas, SKU único, quantidades, total. */
export function validarFormaLote(lote: LoteAbertura, ambienteDoPedido: boolean, hoje: string): ResultadoRegra<null> {
  const l = loteSchema.parse(lote);
  if (!ID_LOTE.test(l.lote_id)) return falha(400, 'Identificador de lote inválido (prefixo ABERT- obrigatório)');
  if (l.is_teste !== ambienteDoPedido) return falha(403, 'Lote pertence a ambiente diferente do pedido');
  if (!l.conta_contratante_id) return falha(400, 'Lote sem conta contratante');
  if (!DATA.test(l.data_referencia)) return falha(400, 'Data de referência inválida (AAAA-MM-DD)');
  if (l.data_referencia > hoje) return falha(400, 'Data de referência no futuro');
  if (!ARMAZEM.test(l.armazem_ref)) return falha(400, 'Armazém de referência inválido');
  if (l.linhas.length < 1 || l.linhas.length > 50) return falha(400, 'O lote deve ter entre 1 e 50 linhas');
  const vistos = new Set<string>();
  for (const x of l.linhas) {
    if (!x.sku || vistos.has(x.sku)) return falha(400, 'Linha de lote com SKU vazio ou repetido');
    vistos.add(x.sku);
    if (!Number.isInteger(x.quantidade) || x.quantidade < 0 || x.quantidade > 1_000_000) return falha(400, `Quantidade inválida na linha ${x.sku}`);
  }
  const soma = l.linhas.reduce((a, x) => a + x.quantidade, 0);
  if (!Number.isInteger(l.total_un) || l.total_un !== soma) return falha(409, `Total do lote não coincide com a soma das linhas (${soma} ≠ ${l.total_un})`);
  if (soma === 0) return falha(400, 'Lote sem quantidade a aplicar');
  return { ok: true, valor: null };
}

/** A conta do lote tem de existir, estar ATIVO e ser do mesmo ambiente do lote. */
export function validarContaDoLote(conta: ContaAbertura | null, lote: { is_teste: boolean }): ResultadoRegra<null> {
  if (!conta) return falha(404, 'Conta contratante do lote não encontrada');
  if (conta.status !== 'ATIVO') return falha(409, 'Conta contratante do lote não está activa');
  if (!!conta.is_teste !== lote.is_teste) return falha(403, 'Conta contratante pertence a ambiente diferente do lote');
  return { ok: true, valor: null };
}

/** Um SKU já aberto por OUTRO lote bloqueia, mesmo com o saldo a zero (a autoridade é o registo da operação). */
export function avaliarSobreposicao(
  linhas: { sku: string }[],
  registadas: Record<string, { lote_id: string; quantidade: number }>,
  loteId: string,
): { sobreposta: boolean; conflitos: string[] } {
  const conflitos: string[] = [];
  for (const l of linhas) {
    const r = registadas[l.sku];
    if (r && r.lote_id !== loteId) conflitos.push(`${l.sku} (abertura registada no lote ${r.lote_id}: ${r.quantidade} un)`);
  }
  return { sobreposta: conflitos.length > 0, conflitos };
}

/**
 * Plano linha a linha contra os produtos da conta: SKU tem de existir uma só vez; sobreposição e divergência
 * (produto já com saldo diferente de 0 e do lote) recusam; movimentos anteriores à data de referência recusam
 * (seriam contados duas vezes).
 */
export function planearAbertura(
  lote: LoteAbertura,
  produtos: ProdutoAbertura[],
  registadas: Record<string, { lote_id: string; quantidade: number }>,
  movimentosPorProduto: Record<string, MovimentoAbertura[]>,
): ResultadoRegra<{ plano: LinhaPlano[]; resumo: { linhas: number; a_aplicar: number; sem_alteracao: number; total_un: number; movimentos_posteriores_a_referencia: number } }> {
  const l = loteSchema.parse(lote);
  const plano: LinhaPlano[] = [];
  const faltas: string[] = [];
  const divergentes: string[] = [];
  for (const x of l.linhas) {
    const achados = produtos.filter((p) => p.sku === x.sku);
    if (achados.length !== 1) { faltas.push(`${x.sku}${achados.length ? ' (SKU duplicado na conta)' : ' (SKU inexistente na conta)'}`); continue; }
    const pr = achados[0]!;
    const antes = Number(pr.saldo_abertura_un ?? 0);
    if (antes !== 0 && antes !== x.quantidade) divergentes.push(`${x.sku} (produto com ${antes} un, lote propõe ${x.quantidade} un)`);
    plano.push({ produto_id: pr.id, sku: x.sku, nome: pr.nome ?? '', antes, depois: x.quantidade });
  }
  if (faltas.length) return falha(409, `SKU do lote sem produto correspondente na conta: ${faltas.slice(0, 6).join(', ')}`);
  const sob = avaliarSobreposicao(l.linhas, registadas, l.lote_id);
  if (sob.sobreposta) return falha(409, `Sobreposição recusada — ${sob.conflitos.slice(0, 6).join(', ')}`);
  if (divergentes.length) return falha(409, `O saldo de abertura do produto difere do lote — ${divergentes.slice(0, 6).join(', ')}. Reconcilie antes de aplicar.`);
  const movs = plano.flatMap((p) => movimentosPorProduto[p.produto_id] ?? []);
  const dia = (m: MovimentoAbertura): string => String(m.data_hora ?? '').slice(0, 10);
  const anteriores = movs.filter((m) => dia(m) < l.data_referencia);
  if (anteriores.length) return falha(409, `Existem ${anteriores.length} movimento(s) anteriores à data de referência nos SKUs do lote: seriam contados duas vezes pela abertura.`);
  return {
    ok: true,
    valor: {
      plano,
      resumo: {
        linhas: plano.length,
        a_aplicar: plano.filter((p) => p.antes !== p.depois).length,
        sem_alteracao: plano.filter((p) => p.antes === p.depois).length,
        total_un: plano.reduce((a, p) => a + p.depois, 0),
        movimentos_posteriores_a_referencia: movs.length,
      },
    },
  };
}

export type EstadoLote = 'APLICADO' | 'INCONSISTENTE' | 'PARCIAL' | 'FALHADO' | 'NAO_APLICADO' | 'EM_APLICACAO';

/** Só um lote CONCLUIDA com todas as linhas aplicadas conta como aplicado; CONCLUIDA incompleto é INCONSISTENTE. */
export function estadoDoLote(e: { status?: string | null; linhas_aplicadas?: number | null; linhas_total?: number | null }): { estado: EstadoLote; validado: boolean } {
  const status = e.status || 'NAO_APLICADO';
  const aplicadas = Number(e.linhas_aplicadas ?? 0);
  const total = Number(e.linhas_total ?? 0);
  const completo = status === 'CONCLUIDA' && total > 0 && aplicadas === total;
  const parcial = aplicadas > 0 && !completo;
  const estado: EstadoLote = completo ? 'APLICADO'
    : status === 'CONCLUIDA' ? 'INCONSISTENTE'
    : parcial ? 'PARCIAL'
    : status === 'FALHADA' ? 'FALHADO'
    : status === 'NAO_APLICADO' ? 'NAO_APLICADO'
    : 'EM_APLICACAO';
  return { estado, validado: completo };
}

/** Oficial só com aplicação completa E projeção confirmada. */
export function loteOficial(aplicacaoCompleta: boolean, projecaoConcluida: boolean): boolean {
  return aplicacaoCompleta && projecaoConcluida;
}
