// Regras puras dos cupões de troca (réplica de base44/shared/cupoesTroca.ts e saldoCupoes.ts do app Campo). Não lê nem grava nada:
// recebem os movimentos já lidos e devolvem blocos, números livres, verificação de troca e saldos.

export type MovimentoCupao = {
  id: string; tipo: string; loja: string; serie_inicial?: string | number; serie_final?: string | number;
  quantidade?: number; cupao_numero?: string; promotora_id?: string; saldo_delta?: number;
  anula_movimento_id?: string; talao_ultimo_usado?: number; criado_em?: string; talao_ajustado_em?: string;
};
export type Bloco = { id: string; si: number; sf: number; quantidade: number; talao_ultimo_usado: number; entregue_em: string; ajustado_em: string };

// tipo-unknown: texto livre do utilizador ou da base, normalizado aqui
const soDigitos = (v: unknown): string => String(v ?? '').replace(/\D/g, '');
const tempo = (s: string | undefined): number => { const t = new Date(s || 0).getTime(); return Number.isFinite(t) ? t : 0; };
const ehInteiro = (s: string): boolean => s.length > 0 && s.split('').every((c) => c >= '0' && c <= '9');

/** Divide por espaço, vírgula, ponto, ;, _, /, quebra de linha, hífen, «a» (intervalo) e «e»; faixas «51201-51300» expandem. Devolve só dígitos. */
// tipo-unknown: entrada livre do utilizador, validada aqui
export function parseNumerosCupoes(entrada: unknown): string[] {
  if (Array.isArray(entrada)) return entrada.map((n) => soDigitos(n)).filter(Boolean);
  const bruto = String(entrada ?? '').trim();
  if (!bruto) return [];
  let texto = '';
  for (const c of bruto) texto += ',;._/\\\r\n\t'.includes(c) ? ' ' : c;
  const fichas = texto.split(' ').filter(Boolean);
  // «51201-51300» (5 dígitos de cada lado) vira «51201 a 51300»; qualquer outro hífen separa.
  const tokens: string[] = [];
  for (const f of fichas) {
    const partes = f.split('-');
    const p0 = partes[0] ?? ''; const p1 = partes[1] ?? '';
    if (partes.length === 2 && p0.length === 5 && p1.length === 5 && ehInteiro(p0) && ehInteiro(p1)) tokens.push(p0, 'a', p1);
    else for (const p of partes) if (p) tokens.push(p);
  }
  const numeros: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i] ?? ''; const baixo = t.toLowerCase();
    if ((baixo === 'a' || baixo === 'e') && i > 0 && i < tokens.length - 1 && ehInteiro(tokens[i - 1] ?? '') && ehInteiro(tokens[i + 1] ?? '')) {
      if (baixo === 'a') {
        const ini = parseInt(tokens[i - 1] ?? '', 10); const fim = parseInt(tokens[i + 1] ?? '', 10);
        for (let n = Math.min(ini, fim) + 1; n <= Math.max(ini, fim); n++) numeros.push(String(n));
        i++;
      }
      continue;
    }
    const d = soDigitos(t);
    if (d) numeros.push(d);
  }
  return numeros;
}

export type ListaCupoes = { numeros: string[] } | { erro: string; codigo: 'QUANTIDADE_NUMEROS_INVALIDA' | 'NUMERO_BILHETE_INCOMPLETO' | 'CUPOM_REPETIDO' };

/** Exatamente `quantidade` números de 5 dígitos, sem repetidos. */
// tipo-unknown: entrada livre do utilizador, validada aqui
export function validarListaCupoes(entrada: unknown, quantidade: number): ListaCupoes {
  const numeros = parseNumerosCupoes(entrada);
  if (numeros.length !== quantidade) return { erro: `Introduz exatamente ${quantidade} números de bilhete, um por voucher. Recebidos: ${numeros.length} (${numeros.join(', ') || 'nenhum'}).`, codigo: 'QUANTIDADE_NUMEROS_INVALIDA' };
  if (numeros.some((n) => n.length !== 5)) return { erro: 'Cada número de bilhete tem de estar completo, com 5 dígitos.', codigo: 'NUMERO_BILHETE_INCOMPLETO' };
  if (new Set(numeros).size !== numeros.length) return { erro: 'Há números de bilhete repetidos no mesmo registo.', codigo: 'CUPOM_REPETIDO' };
  return { numeros };
}

/** Números já usados: consumos/perdas/devoluções com quantidade ≠ 0 (movimentos anulados não contam) e vouchers válidos. TRANSFERENCIA nunca entra. */
export function numerosUsados(movimentos: MovimentoCupao[], vouchersValidos: string[] = []): Set<string> {
  const usados = new Set<string>();
  for (const m of movimentos) {
    if (!['ENTREGA_CONSUMIDOR', 'PERDA', 'DEVOLUCAO'].includes(m.tipo) || m.quantidade === 0) continue;
    parseNumerosCupoes(m.cupao_numero).forEach((n) => usados.add(n));
  }
  for (const v of vouchersValidos) parseNumerosCupoes(v).forEach((n) => usados.add(n));
  return usados;
}

/**
 * Blocos da loja (ENTREGA_PROMOTORA e AJUSTE_CONTAGEM) com série válida. Fica o bloco com cupões reais (quantidade > 0, talão ancorado
 * ou consumos na série); a mesma série não repete (ganha âncora > entrega real > declaração). Ordem: ancorados primeiro (o ajustado
 * mais recentemente à frente), depois a entrega mais recente. O bloco ativo é o primeiro com livres.
 */
export function blocosDaLoja(movimentos: MovimentoCupao[], usados: Set<string>): Bloco[] {
  const mapeados: Bloco[] = [];
  for (const m of movimentos) {
    if (m.tipo !== 'ENTREGA_PROMOTORA' && m.tipo !== 'AJUSTE_CONTAGEM') continue;
    const si = Number(m.serie_inicial); const sf = Number(m.serie_final);
    if (!Number.isFinite(si) || !Number.isFinite(sf) || si <= 0 || sf < si) continue;
    mapeados.push({ id: m.id, si, sf, quantidade: Number(m.quantidade) || 0, talao_ultimo_usado: Number(m.talao_ultimo_usado) || 0, entregue_em: m.criado_em ?? '', ajustado_em: m.talao_ajustado_em ?? '' });
  }
  const temConsumos = (b: Bloco): boolean => { for (let n = b.si; n <= b.sf; n++) if (usados.has(String(n))) return true; return false; };
  const forca = (b: Bloco): number => (b.talao_ultimo_usado > 0 ? 2 : b.quantidade > 0 ? 1 : 0);
  const porSerie = new Map<string, Bloco>();
  for (const b of mapeados.filter((x) => x.quantidade > 0 || x.talao_ultimo_usado > 0 || temConsumos(x))) {
    const k = `${b.si}-${b.sf}`; const ex = porSerie.get(k);
    const maisRecente = !!ex && forca(b) === 2 && forca(ex) === 2 && tempo(b.ajustado_em || b.entregue_em) >= tempo(ex.ajustado_em || ex.entregue_em); // duas âncoras na mesma série: vale a mais recente
    if (!ex || forca(b) > forca(ex) || maisRecente) porSerie.set(k, b);
  }
  return [...porSerie.values()].sort((a, b) => {
    const aa = a.talao_ultimo_usado > 0 ? 0 : 1; const ba = b.talao_ultimo_usado > 0 ? 0 : 1;
    if (aa !== ba) return aa - ba;
    if (aa === 0) return tempo(b.ajustado_em || b.entregue_em) - tempo(a.ajustado_em || a.entregue_em);
    return tempo(b.entregue_em) - tempo(a.entregue_em);
  });
}

/** Último número usado do talão: a âncora manda (limitada ao fim do bloco); sem âncora, o maior número gravado no bloco. */
export function ultimoContiguoBloco(b: Bloco, usados: Set<string>): number {
  if (b.talao_ultimo_usado > 0) return Math.min(b.talao_ultimo_usado, b.sf);
  let ultimo = 0;
  for (const n of usados) { const x = Number(n); if (x >= b.si && x <= b.sf && x > ultimo) ultimo = x; }
  return ultimo;
}

/** «Usado» respeitando a âncora do bloco a que o número pertence; fora de qualquer bloco vale o conjunto de usados. */
export function numeroUsadoComAncora(numero: string, blocos: Bloco[], usados: Set<string>): boolean {
  const x = Number(numero);
  for (const b of blocos) if (x >= b.si && x <= b.sf) return b.talao_ultimo_usado > 0 ? x <= b.talao_ultimo_usado : usados.has(String(x));
  return usados.has(String(x));
}

/** Livres de verdade do bloco: sem usados nem reservados (pedidos de correção pendentes); com âncora, só depois dela. */
export function livresDoBloco(b: Bloco, usados: Set<string>, reservados: Set<string> = new Set()): string[] {
  const livres: string[] = [];
  const inicio = b.talao_ultimo_usado > 0 ? Math.max(b.si, b.talao_ultimo_usado + 1) : b.si;
  for (let n = inicio; n <= b.sf; n++) { const s = String(n); if (!usados.has(s) && !reservados.has(s)) livres.push(s); }
  return livres;
}

export type Proposta = { bloco: Bloco | null; bloco_seguinte: Bloco | null; numeros: string[]; bloco_esgotado: boolean; restantes: number; passou_bloco: { de: string; para: string } | null };

/** Próximos N números livres: gasta o bloco em uso até esgotar, só depois passa ao seguinte (avisa); cada número físico propõe-se uma vez. */
export function proximosNumerosBloco(blocos: Bloco[], usados: Set<string>, reservados: Set<string>, quantidade: number): Proposta {
  if (!blocos.length) return { bloco: null, bloco_seguinte: null, numeros: [], bloco_esgotado: true, restantes: 0, passou_bloco: null };
  const livres = new Map(blocos.map((b) => [b, livresDoBloco(b, usados, reservados)] as const));
  const numeros: string[] = []; const vistos = new Set<string>();
  let recomendado: Bloco | null = null; let seguinteUsado: Bloco | null = null;
  for (const b of blocos) {
    if (numeros.length >= quantidade) break;
    const lv = livres.get(b) ?? [];
    if (!lv.length) continue;
    if (!recomendado) recomendado = b; else if (!seguinteUsado) seguinteUsado = b;
    for (const n of lv) { if (vistos.has(n)) continue; vistos.add(n); numeros.push(n); if (numeros.length >= quantidade) break; }
  }
  const uniao = new Set<string>();
  for (const lv of livres.values()) lv.forEach((n) => uniao.add(n));
  let seguinte: Bloco | null = null;
  if (recomendado) for (const c of blocos.slice(blocos.indexOf(recomendado) + 1)) if ((livres.get(c) ?? []).length) { seguinte = c; break; }
  const nome = (b: Bloco): string => `${b.si}-${b.sf}`;
  return { bloco: recomendado ?? blocos[0] ?? null, bloco_seguinte: seguinte, numeros, bloco_esgotado: numeros.length < quantidade, restantes: uniao.size,
    passou_bloco: recomendado && seguinteUsado ? { de: nome(recomendado), para: nome(seguinteUsado) } : null };
}

export type ResultadoTroca = { numero: string; usado: boolean; fora_bloco: boolean };

/** Cada número da troca: «fora do bloco» só se estiver fora de TODOS os blocos da loja; «usado» respeita a âncora. */
export function verificarCupoesTroca(blocos: Bloco[], usados: Set<string>, numeros: string[]): ResultadoTroca[] {
  return numeros.map((numero) => ({ numero, usado: numeroUsadoComAncora(numero, blocos, usados), fora_bloco: !blocos.some((b) => Number(numero) >= b.si && Number(numero) <= b.sf) }));
}

/** Saldo da pessoa = soma de saldo_delta dos movimentos de todos os seus ids, arredondada a 2 casas; as transferências entre ids anulam-se. */
export function saldoPromotora(movimentos: MovimentoCupao[], ids: string[]): number {
  const meus = new Set(ids.filter(Boolean));
  const total = movimentos.filter((m) => m.promotora_id && meus.has(m.promotora_id)).reduce((s, m) => s + (Number(m.saldo_delta) || 0), 0);
  return Math.round(total * 100) / 100 || 0;
}

export type SaldoBloco = { serie_inicial: string; serie_final: string; entregue: number; consumido: number; saldo: number; saldo_display: number };

/** Saldo de cada bloco da pessoa, sem somar blocos entre si: consumos/perdas contam contra o bloco que contém o número, devoluções a favor, anulados fora. */
export function saldoPorBloco(movimentos: MovimentoCupao[]): SaldoBloco[] {
  const anulados = new Set(movimentos.filter((m) => m.tipo === 'ANULACAO' && m.anula_movimento_id).map((m) => m.anula_movimento_id as string));
  const blocos = new Map<string, { si: number; sf: number; entregue: number; consumido: number }>();
  for (const m of movimentos) {
    if (m.tipo !== 'ENTREGA_PROMOTORA') continue;
    const si = parseInt(soDigitos(m.serie_inicial), 10); const sf = parseInt(soDigitos(m.serie_final), 10);
    if (!si || !sf || sf < si) continue;
    const k = `${si}-${sf}`; const b = blocos.get(k) ?? { si, sf, entregue: 0, consumido: 0 };
    b.entregue += Number(m.quantidade) || sf - si + 1; blocos.set(k, b);
  }
  for (const m of movimentos) {
    if (anulados.has(m.id) || !['ENTREGA_CONSUMIDOR', 'DEVOLUCAO', 'PERDA'].includes(m.tipo)) continue;
    for (const n of parseNumerosCupoes(m.cupao_numero)) {
      const x = parseInt(n, 10);
      const b = [...blocos.values()].find((c) => x >= c.si && x <= c.sf);
      if (b) b.consumido += m.tipo === 'DEVOLUCAO' ? -1 : 1;
    }
  }
  return [...blocos.values()].map((b) => ({ serie_inicial: String(b.si), serie_final: String(b.sf), entregue: b.entregue, consumido: b.consumido, saldo: b.entregue - b.consumido, saldo_display: Math.max(0, b.entregue - b.consumido) }));
}
