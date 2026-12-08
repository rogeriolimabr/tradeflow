// Tipos de campo do núcleo. Cada tipo sabe converter o valor recebido no valor guardado.
// Extensível: um módulo pode registar um tipo novo com registrarTipoCampo().
import type { DefCampo, Valor } from './tipos.ts';
import { vazio, lerNumero, lerData, normalizarTelefone, telefoneValido, REGEX_EMAIL, chaveBusca } from './texto.ts';

/** Valor bruto que chega a um campo (formulário, CSV, API). */
export type Bruto = Valor;
export type Normalizado = { valor: Valor; erro?: undefined } | { erro: string; valor?: undefined };

export interface TipoCampo {
  normalizar: (c: DefCampo, bruto: Bruto) => Normalizado;
  vazioPadrao?: (c: DefCampo) => Valor;
}

const MAX_TEXTO_LONGO = 2000;
const TIPOS = new Map<string, TipoCampo>();

export function registrarTipoCampo(nome: string, tipo: TipoCampo): void {
  if (TIPOS.has(nome)) throw new Error(`Tipo de campo já registado: ${nome}`);
  TIPOS.set(nome, tipo);
}

export function tipoCampo(nome: string): TipoCampo | null {
  return TIPOS.get(nome) ?? null;
}

/** Texto simples a partir de um valor bruto (listas e objetos não são texto). */
const texto = (b: Bruto): string => (typeof b === 'object' && b !== null ? '' : String(b ?? ''));

function lerBooleano(v: Bruto): boolean | undefined {
  if (typeof v === 'boolean') return v;
  const s = chaveBusca(texto(v));
  if (['true', '1', 'sim', 's', 'yes', 'ativo', 'ativa'].includes(s)) return true;
  if (['false', '0', 'nao', 'n', 'no', 'inativo', 'inativa'].includes(s)) return false;
  return undefined;
}

function numerico(c: DefCampo, bruto: Bruto, ajustar: (n: number) => number = (n) => n): Normalizado {
  const n = lerNumero(typeof bruto === 'number' ? bruto : texto(bruto));
  if (!Number.isFinite(n)) return { erro: 'Número inválido.' };
  if (c.tipo === 'inteiro' && !Number.isInteger(n)) return { erro: 'Use um número inteiro.' };
  if (c.min !== undefined && n < c.min) return { erro: `Mínimo: ${c.min}.` };
  if (c.max !== undefined && n > c.max) return { erro: `Máximo: ${c.max}.` };
  return { valor: ajustar(n) };
}

registrarTipoCampo('texto', {
  normalizar(c, bruto) {
    const s = texto(bruto).replace(/\s+/g, ' ').trim();
    return c.max && s.length > c.max ? { erro: `Máximo de ${c.max} caracteres.` } : { valor: s };
  },
});
registrarTipoCampo('textoLongo', {
  normalizar(_c, bruto) {
    const s = texto(bruto).replace(/\r\n/g, '\n').trim();
    return s.length > MAX_TEXTO_LONGO ? { erro: `Máximo de ${MAX_TEXTO_LONGO} caracteres.` } : { valor: s };
  },
});
registrarTipoCampo('email', {
  normalizar(_c, bruto) {
    const s = texto(bruto).trim().toLowerCase();
    return REGEX_EMAIL.test(s) && s.length <= 120 ? { valor: s } : { erro: 'E-mail inválido.' };
  },
});
registrarTipoCampo('telefone', {
  normalizar(_c, bruto) {
    const s = normalizarTelefone(texto(bruto));
    return telefoneValido(s) ? { valor: s } : { erro: 'Telefone inválido (use 9 dígitos, ex.: 923 000 111).' };
  },
});
registrarTipoCampo('numero', { normalizar: (c, b) => numerico(c, b) });
registrarTipoCampo('inteiro', { normalizar: (c, b) => numerico(c, b) });
registrarTipoCampo('moeda', { normalizar: (c, b) => numerico(c, b, (n) => Math.round(n * 100) / 100) });
registrarTipoCampo('coordenada', { normalizar: (c, b) => numerico(c, b, (n) => Math.round(n * 1e7) / 1e7) });
registrarTipoCampo('booleano', {
  vazioPadrao: (c) => c.padrao ?? false,
  normalizar(_c, bruto) {
    const b = lerBooleano(bruto);
    return b === undefined ? { erro: 'Use sim ou não.' } : { valor: b };
  },
});
registrarTipoCampo('enum', {
  normalizar(c, bruto) {
    const k = chaveBusca(texto(bruto));
    const o = (c.opcoes ?? []).find((x) => chaveBusca(x.valor) === k || chaveBusca(x.rotulo) === k);
    return o ? { valor: o.valor } : { erro: 'Opção inválida.' };
  },
});
registrarTipoCampo('data', {
  normalizar(_c, bruto) {
    const d = lerData(texto(bruto));
    return d ? { valor: d } : { erro: 'Data inválida (DD/MM/AAAA).' };
  },
});
registrarTipoCampo('dataHora', {
  normalizar(_c, bruto) {
    const d = new Date(typeof bruto === 'number' ? bruto : texto(bruto));
    return Number.isNaN(d.getTime()) ? { erro: 'Data/hora inválida.' } : { valor: d.toISOString() };
  },
});
registrarTipoCampo('ref', {
  normalizar(_c, bruto) {
    const s = texto(bruto).trim();
    return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? { valor: s } : { erro: 'Referência inválida.' };
  },
});
registrarTipoCampo('cor', {
  normalizar(_c, bruto) {
    const s = texto(bruto).trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? { valor: s.toUpperCase() } : { erro: 'Cor inválida (ex.: #FCE94F).' };
  },
});
registrarTipoCampo('ean', {
  normalizar(_c, bruto) {
    const s = texto(bruto).replace(/[\s-]/g, '');
    return /^\d{8,14}$/.test(s) ? { valor: s } : { erro: 'O EAN deve ter de 8 a 14 dígitos.' };
  },
});

// Imagem: endereço de um ficheiro guardado pelo TradeFlow ("arq:<empresa>/<nome>") ou de outro sistema (https://…).
export const PREFIXO_ARQUIVO = 'arq:';
registrarTipoCampo('imagem', {
  normalizar(c, bruto) {
    const s = texto(bruto).trim();
    if (c.marcador && s === c.marcador) return { valor: s };
    if (s.startsWith(PREFIXO_ARQUIVO) && /^arq:[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,64}\.(jpg|png|webp)$/.test(s)) return { valor: s };
    if (/^https:\/\/[^\s"'<>]{4,600}$/.test(s)) return { valor: s };
    return { erro: 'Imagem inválida.' };
  },
});

/** Converte um valor de entrada no valor guardado. Devolve { valor } ou { erro }. */
export function normalizarCampo(c: DefCampo, bruto: Bruto): Normalizado {
  const tipo = TIPOS.get(c.tipo);
  if (!tipo) return { erro: `Tipo de campo desconhecido: ${c.tipo}` };
  if (vazio(bruto)) return { valor: tipo.vazioPadrao ? tipo.vazioPadrao(c) : null };
  return tipo.normalizar(c, bruto);
}
