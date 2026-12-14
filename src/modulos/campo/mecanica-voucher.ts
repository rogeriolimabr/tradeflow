// Mecânica de vouchers da ação Cowbell (réplica de base44/shared/cowbellMecanica.ts): tabela autoritativa, validada no servidor.

export type Embalagem = { valor: string; rotulo: string; vouchersPorUn: number; minUnidades?: number };

export const EMBALAGENS_MECANICA: readonly Embalagem[] = [
  { valor: '12g', rotulo: 'Cowbell 12g', vouchersPorUn: 0.05, minUnidades: 20 },
  { valor: '350g', rotulo: 'Cowbell 350g', vouchersPorUn: 2 },
  { valor: '800g', rotulo: 'Cowbell 800g', vouchersPorUn: 3 },
  { valor: '1500g', rotulo: 'Cowbell 1500g', vouchersPorUn: 4 },
  { valor: '900g_lata', rotulo: 'Lata 900g', vouchersPorUn: 5 },
  { valor: 'choco_250g', rotulo: 'Choco 250g', vouchersPorUn: 4 },
];

export type ErroMecanica = 'EMBALAGEM_FORA_DA_MECANICA' | 'QUANTIDADE_INVALIDA';
export type ItemEmbalagem = { tipo: string; qtd: number };

/** Vouchers de uma embalagem: 12g = 1 por cada 20 (mínimo 20); as outras = N por unidade. */
export function calcularVouchers(tipo: string, quantidade: unknown): { vouchers: number } | { erro: ErroMecanica } { // tipo-unknown: quantidade vem de formulário
  const m = EMBALAGENS_MECANICA.find((e) => e.valor === tipo);
  if (!m) return { erro: 'EMBALAGEM_FORA_DA_MECANICA' };
  const n = Math.trunc(Number(quantidade));
  if (!Number.isFinite(n) || n < 1) return { erro: 'QUANTIDADE_INVALIDA' };
  if (m.minUnidades) {
    const v = Math.floor(n / m.minUnidades);
    return v < 1 ? { erro: 'QUANTIDADE_INVALIDA' } : { vouchers: v };
  }
  return { vouchers: n * m.vouchersPorUn };
}

/** Várias embalagens na mesma fatura: soma dos vouchers, com o detalhe de cada uma. */
export function calcularVouchersLista(itens: readonly ItemEmbalagem[]):
  { vouchers: number; embalagens: number; detalhe: { tipo: string; qtd: number; vouchers: number }[] } | { erro: ErroMecanica } {
  if (!Array.isArray(itens) || !itens.length) return { erro: 'QUANTIDADE_INVALIDA' };
  let vouchers = 0; let embalagens = 0;
  const detalhe: { tipo: string; qtd: number; vouchers: number }[] = [];
  for (const it of itens) {
    const c = calcularVouchers(it.tipo, it.qtd);
    if ('erro' in c) return c;
    const qtd = Math.trunc(Number(it.qtd));
    vouchers += c.vouchers; embalagens += qtd; detalhe.push({ tipo: it.tipo, qtd, vouchers: c.vouchers });
  }
  return vouchers < 1 ? { erro: 'QUANTIDADE_INVALIDA' } : { vouchers, embalagens, detalhe };
}

/** Valor em kwanzas tolerante à notação angolana: «1.118,50» e «1,118.50» dão 1118,5; vírgula com 3 dígitos = milhares. */
export function parseValorKz(bruto: unknown): number { // tipo-unknown: texto livre do formulário
  if (bruto == null) return 0;
  let s = String(bruto).trim().replace(/\s/g, '').replace(/[A-Za-z]/g, '');
  if (!s) return 0;
  const virgula = s.includes(','); const ponto = s.includes('.');
  if (virgula && ponto) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (virgula) s = (s.split(',').pop() ?? '').length === 3 ? s.replace(/,/g, '') : s.replace(/,/g, '.');
  else if (ponto && (s.split('.').pop() ?? '').length === 3 && s.split('.').length === 2) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** Normaliza o texto de um produto lido na fatura para o tipo da mecânica (null = fora da mecânica). */
export function mapearProduto(texto: string): { tipo: string | null; naMecanica: boolean; rotulo: string } {
  const t = String(texto ?? '').toUpperCase().replace(/\s+/g, ' ').trim();
  const g = Number(t.match(/(\d{2,4})\s*G/)?.[1] ?? 0);
  const fora = (nome: string) => ({ tipo: null, naMecanica: false, rotulo: `${nome} ${g || '?'}g (não entra)` });
  const dentro = (tipo: string, rotulo: string) => ({ tipo, naMecanica: true, rotulo });
  if (/CHOCO/.test(t)) return g === 250 ? dentro('choco_250g', 'Choco 250g') : fora('Choco');
  if (/LATA/.test(t)) return g === 900 ? dentro('900g_lata', 'Lata 900g') : fora('Lata');
  if (g === 12 || g === 350 || g === 800 || g === 1500) return dentro(`${g}g`, `Cowbell ${g}g`);
  if (g === 900) return dentro('900g_lata', 'Cowbell 900g (lata)');
  return g > 0 ? fora('Cowbell') : { tipo: null, naMecanica: false, rotulo: t || '(produto não identificado)' };
}

export type RegrasMecanica = { embalagens_por_voucher?: unknown; limite_vouchers_por_participante?: unknown; voucher_max_por_dia?: unknown }; // tipo-unknown: valor vindo de formulário

/** Erros dos números da mecânica configurada: inteiros não negativos; embalagens por voucher ≥1. */
export function errosMecanica(r: RegrasMecanica): Record<string, string> {
  const erros: Record<string, string> = {};
  const inteiro = (v: unknown) => v == null || v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0); // tipo-unknown: valor vindo de formulário
  if (!inteiro(r.embalagens_por_voucher) || Number(r.embalagens_por_voucher ?? 1) < 1) erros.embalagens_por_voucher = 'Use um inteiro de 1 em diante.';
  if (!inteiro(r.limite_vouchers_por_participante)) erros.limite_vouchers_por_participante = 'Use um inteiro ≥ 0 (0 = sem limite).';
  if (!inteiro(r.voucher_max_por_dia)) erros.voucher_max_por_dia = 'Use um inteiro ≥ 0 (0 = sem limite).';
  return erros;
}
