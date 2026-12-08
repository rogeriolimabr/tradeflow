// Regras puras dos itens do Check Diário (réplica de CheckItem e de src/lib/regraEstoqueFrente.js do Base44).
import { vazio } from '../../nucleo/texto.ts';

export type StatusItem = 'ABASTECIDO' | 'BAIXO' | 'RUPTURA_TOTAL' | 'PROXIMO_VENCIMENTO' | 'VENCIDO' | 'OFF';

/** Dias até à validade em que o item passa a "próximo do vencimento" (Base44: 7). */
export const DIAS_PROXIMO_VENCIMENTO = 7;
export const MSG_ESTOQUE_MENOR_FRENTE = 'O stock é o total de produtos na loja e inclui a frente. Se tem 12 na frente, o stock é no mínimo 12.';
export const TETO_PRECO_KZ = 10_000_000;

const diasAte = (validade: string, hoje: string): number =>
  Math.round((Date.parse(`${validade}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000);

/**
 * Estado calculado (o utilizador nunca o escolhe): validade vencida > validade próxima > ruptura total (0 e 0)
 * > baixo (só há a frente, sem reserva) > abastecido. OFF (fora de sortido) mantém-se se for enviado.
 */
// tipo-unknown: valores vindos de fora; só se convertem em número
export function statusDoItem(estoque: unknown, frente: unknown, validade: string | null | undefined, hoje: string, atual?: unknown): StatusItem {
  if (atual === 'OFF') return 'OFF';
  const e = Number(estoque) || 0;
  const f = Number(frente) || 0;
  if (!vazio(validade)) {
    const dias = diasAte(String(validade), hoje);
    if (Number.isFinite(dias)) {
      if (dias < 0) return 'VENCIDO';
      if (dias <= DIAS_PROXIMO_VENCIMENTO) return 'PROXIMO_VENCIMENTO';
    }
  }
  if (e === 0 && f === 0) return 'RUPTURA_TOTAL';
  if (e > 0 && e <= f) return 'BAIXO';
  return 'ABASTECIDO';
}

/** Única trava de stock: o stock inclui a frente (stock < frente é recusado, cobre stock 0 com frente > 0). */
// tipo-unknown: valores vindos de fora; só se convertem em número
export const estoqueMenorQueFrente = (estoque: unknown, frente: unknown): boolean => (Number(estoque) || 0) < (Number(frente) || 0);

// tipo-unknown: o item vem de fora; só se lêem estes campos
export function validarCheckItem(r: Readonly<Record<string, unknown>>): Record<string, string> {
  const erros: Record<string, string> = {};
  if (vazio(r.produto)) erros.produto = 'Indique o produto.';
  if (estoqueMenorQueFrente(r.estoque_qtd, r.frente)) erros.estoque_qtd = MSG_ESTOQUE_MENOR_FRENTE;
  if (!vazio(r.preco) && (!Number.isInteger(Number(r.preco)) || Number(r.preco) < 0 || Number(r.preco) > TETO_PRECO_KZ)) erros.preco = 'O preço é em Kz inteiros (sem casas decimais).';
  return erros;
}

/** Pontuação da visita (0–100): produto em falta −15, preço rejeitado −10, ruptura total com frente −20, foto repetida −10. */
// tipo-unknown: itens vindos de fora; só se lêem estes campos
export function calcularScoreVisita(itens: ReadonlyArray<{ produto?: unknown; preco_rejeitado?: unknown; frente?: unknown; status?: unknown }>, fotosRepetidas = 0): number {
  let score = 100;
  for (const it of itens) {
    if (vazio(it.produto)) score -= 15;
    if (it.preco_rejeitado === true) score -= 10;
    if ((Number(it.frente) || 0) > 0 && it.status === 'RUPTURA_TOTAL') score -= 20;
  }
  score -= (Number(fotosRepetidas) || 0) * 10;
  return Math.max(0, Math.min(100, score));
}

/** Semáforo da visita: ≥80 verde, 50–79 amarelo, <50 vermelho. */
export const semaforoDeScore = (score: number): 'verde' | 'amarelo' | 'vermelho' => (score >= 80 ? 'verde' : score >= 50 ? 'amarelo' : 'vermelho');

/**
 * Preço digitado em Kz inteiros. "1,35" com preço de tabela > 100 é separador mal colocado: pede confirmação
 * e, ao confirmar, usa o valor da tabela. Milhar explícito ("1.350") está certo.
 */
// tipo-unknown: entrada digitada; só se lê como texto/número
export function interpretarPrecoKz(entrada: unknown, precoTabela: unknown): { valor: number | null; confirmar: boolean; invalido?: boolean } {
  const s = String(entrada ?? '').trim();
  const t = Number(precoTabela) || 0;
  if (!s) return { valor: null, confirmar: false };
  if (/^(\d{1,3})([.,]\d{3})$/.test(s)) return { valor: Number(s.replace(/[.,]/g, '')), confirmar: false };
  if (/^\d+$/.test(s)) return { valor: Number(s), confirmar: false };
  const dec = s.match(/^(\d{1,3})[.,](\d{1,2})$/);
  if (dec && t > 100 && Number(s.replace(',', '.')) < t) return { valor: t, confirmar: true };
  return { valor: null, confirmar: false, invalido: true };
}

// SHA-256 em JavaScript puro: este ficheiro corre também no navegador, onde não há node:crypto (regra M3).
const K = Array.from({ length: 64 }, (_, i) => {
  let n = 2; let c = 0; let p = 0;
  for (; c <= i; n++) { let primo = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { primo = false; break; } if (primo) { p = n; c++; } }
  return Math.floor((Math.cbrt(p) % 1) * 2 ** 32) >>> 0;
});
function sha256(texto: string): string {
  const dados = new TextEncoder().encode(texto);
  const total = Math.ceil((dados.length + 9) / 64) * 64;
  const m = new Uint8Array(total); m.set(dados); m[dados.length] = 0x80;
  new DataView(m.buffer).setUint32(total - 4, dados.length * 8 >>> 0); new DataView(m.buffer).setUint32(total - 8, Math.floor(dados.length * 8 / 2 ** 32));
  const h = [2, 3, 5, 7, 11, 13, 17, 19].map((p) => Math.floor((Math.sqrt(p) % 1) * 2 ** 32) >>> 0);
  const rot = (x: number, n: number): number => (x >>> n) | (x << (32 - n));
  const w = new Array<number>(64);
  for (let o = 0; o < total; o += 64) {
    const v = new DataView(m.buffer, o, 64);
    for (let i = 0; i < 16; i++) w[i] = v.getUint32(i * 4);
    for (let i = 16; i < 64; i++) { const a = w[i - 15]!; const b = w[i - 2]!; w[i] = (w[i - 16]! + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7]! + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) >>> 0; }
    let [a, b, c, d, e, f, g, hh] = h as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) >>> 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((x, i) => { h[i] = (h[i]! + x) >>> 0; });
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}

/** SHA-256 do bloco (loja + ficha + produto + frente + stock + preço): o mesmo bloco reenviado dá o mesmo hash e é recusado (Base44: 409). */
// tipo-unknown: valores vindos de fora; só entram no texto do hash
export const hashBlocoItem = (r: Readonly<Record<string, unknown>>): string =>
  sha256([r.loja_id, r.check_diario_id, r.produto, r.frente, r.estoque_qtd, r.preco].map((v) => String(v ?? '')).join('|'));
export const sha256Texto = sha256;
