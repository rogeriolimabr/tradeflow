// Utilitários de texto, número, data e telefone partilhados entre servidor e navegador.
// Não usam Intl: no Termux o Node pode vir sem dados ICU completos.

/** O que estas funções aceitam: qualquer valor simples vindo de um campo, de um CSV ou da interface. */
export type Entrada = string | number | boolean | null | undefined;

export function semAcentos(valor: Entrada): string {
  const s = String(valor ?? '');
  try {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  } catch {
    return s;
  }
}

/** Forma canónica para busca e comparação de duplicados. */
export function chaveBusca(valor: Entrada): string {
  return semAcentos(valor).toLowerCase().replace(/\s+/g, ' ').trim();
}

// tipo-unknown: aceita qualquer valor de campo (também listas e objetos) para dizer se está vazio.
export function vazio(valor: unknown): boolean {
  return valor === null || valor === undefined || (typeof valor === 'string' && valor.trim() === '');
}

function agruparMilhares(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatarNumero(valor: Entrada, casas = 0): string {
  if (vazio(valor) || Number.isNaN(Number(valor))) return '';
  const n = Number(valor);
  const [int = '0', dec] = Math.abs(n).toFixed(casas).split('.');
  return `${n < 0 ? '-' : ''}${agruparMilhares(int)}${dec ? ',' + dec : ''}`;
}

export function formatarKz(valor: Entrada): string {
  if (vazio(valor)) return '';
  return `${formatarNumero(valor, Number(valor) % 1 === 0 ? 0 : 2)} Kz`;
}

/** Aceita 1234.5 / "1.234,50" / "1234,5" / "1 234". Devolve NaN se inválido. */
export function lerNumero(valor: Entrada): number {
  if (typeof valor === 'number') return valor;
  let s = String(valor ?? '').trim().replace(/\s|kz|aoa/gi, '');
  if (s === '') return NaN;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

/** Aceita AAAA-MM-DD ou DD/MM/AAAA. Devolve AAAA-MM-DD ou null. */
export function lerData(valor: Entrada): string | null {
  const s = String(valor ?? '').trim();
  let a: string;
  let m: string;
  let d: string;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  const pt = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (iso?.[1] && iso[2] && iso[3]) [a, m, d] = [iso[1], iso[2], iso[3]];
  else if (pt?.[1] && pt[2] && pt[3]) [d, m, a] = [pt[1], pt[2], pt[3]];
  else return null;
  const dt = new Date(Date.UTC(+a, +m - 1, +d));
  if (dt.getUTCFullYear() !== +a || dt.getUTCMonth() !== +m - 1 || dt.getUTCDate() !== +d) return null;
  return `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

export function formatarData(iso: Entrada): string {
  if (!iso) return '';
  const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  return r ? `${r[3]}/${r[2]}/${r[1]}` : '';
}

export const FUSO_PADRAO = 'Africa/Luanda';
const LUANDA_MS = 3600000; // Luanda é UTC+1 o ano todo (sem horário de verão)

function fusoValido(fuso: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

// O fuso da operação: definido por NEXT_PUBLIC_TF_FUSO (igual no servidor e no navegador); inválido ou vazio = Luanda.
let fusoOperacao = FUSO_PADRAO;

/** Fuso (nome IANA) em que se mostram as datas e horas; um nome inválido é recusado. */
export function definirFusoOperacao(fuso: string): void {
  if (!fusoValido(fuso)) throw new Error(`Fuso horário inválido: ${fuso}`);
  fusoOperacao = fuso;
}

export const fusoDaOperacao = (): string => fusoOperacao;

const fusoDoAmbiente = (typeof process !== 'undefined' ? process.env['NEXT_PUBLIC_TF_FUSO'] : undefined)?.trim();
if (fusoDoAmbiente && fusoValido(fusoDoAmbiente)) fusoOperacao = fusoDoAmbiente;

/** "DD/MM/AAAA HH:MM" no fuso da operação (Luanda por omissão), igual em qualquer aparelho. */
export function formatarDataHora(iso: Entrada, fuso: string = fusoOperacao): string {
  if (!iso || typeof iso === 'boolean') return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  if (fuso === FUSO_PADRAO || !fusoValido(fuso)) {
    // Sem Intl (Termux sem ICU) e para Luanda: aritmética em UTC.
    const l = new Date(dt.getTime() + LUANDA_MS);
    const p2 = (n: number) => String(n).padStart(2, '0');
    return `${p2(l.getUTCDate())}/${p2(l.getUTCMonth() + 1)}/${l.getUTCFullYear()} ${p2(l.getUTCHours())}:${p2(l.getUTCMinutes())}`;
  }
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(dt);
  const v = (t: string): string => partes.find((x) => x.type === t)?.value ?? '';
  return `${v('day')}/${v('month')}/${v('year')} ${v('hour')}:${v('minute')}`;
}

/**
 * Normaliza telefones de Angola para "+244 9XX XXX XXX".
 * Outros formatos internacionais são mantidos (apenas limpos).
 */
export function normalizarTelefone(valor: Entrada): string | null {
  const bruto = String(valor ?? '').trim();
  if (!bruto) return null;
  let digitos = bruto.replace(/\D/g, '');
  if (bruto.startsWith('00')) digitos = digitos.slice(2);
  if (digitos.length === 9 && digitos.startsWith('9')) digitos = '244' + digitos;
  if (digitos.length === 12 && digitos.startsWith('2449')) {
    return `+244 ${digitos.slice(3, 6)} ${digitos.slice(6, 9)} ${digitos.slice(9)}`;
  }
  return (bruto.startsWith('+') || bruto.startsWith('00') ? '+' : '') + digitos;
}

export function telefoneValido(valor: Entrada): boolean {
  const d = String(valor ?? '').replace(/\D/g, '');
  return d.length >= 7 && d.length <= 15;
}

export const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Valida o dígito verificador de EAN-8, UPC-12, EAN-13 e GTIN-14. */
export function eanValido(codigo: Entrada): boolean {
  const s = String(codigo ?? '').replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(s.length)) return false;
  const digitos = s.split('').map(Number);
  const verificador = digitos.pop();
  let soma = 0;
  let peso = 3;
  for (let i = digitos.length - 1; i >= 0; i--) {
    soma += (digitos[i] ?? 0) * peso;
    peso = peso === 3 ? 1 : 3;
  }
  return (10 - (soma % 10)) % 10 === verificador;
}

/** Nome que parece um login (sem espaço, com dígitos, @ ou ponto). */
export function nomePareceLogin(nome: Entrada): boolean {
  const s = String(nome ?? '').trim();
  return Boolean(s) && (!s.includes(' ') || /[@\d_]/.test(s) || /\.\w/.test(s));
}

/** Distância em metros entre duas coordenadas (Haversine). */
export function distanciaMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
