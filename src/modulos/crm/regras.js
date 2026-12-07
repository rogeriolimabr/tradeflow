// Regras puras do CRM: as MESMAS chaves de deduplicação que a base de dados calcula
// (colunas geradas telefone_norm / nif_norm em db/esquema), para avisar antes de gravar.
import { vazio } from '../../nucleo/texto.ts';

/** 923 000 111 = +244923000111 = 00244 923-000-111 → "244923000111". */
export function telefoneNorm(v) {
  if (vazio(v)) return null;
  const d = String(v).replace(/[\s+\-().]/g, '');
  if (d.length === 9 && d.startsWith('9')) return `244${d}`;
  if (d.startsWith('00244')) return d.slice(2);
  return d;
}

export function nifNorm(v) {
  return vazio(v) ? null : String(v).replace(/[\s\-.]/g, '').toUpperCase();
}

/** Tem algo que o identifique sem ambiguidade? (sem isso não há como evitar duplicados) */
export const temIdentificador = (c) => ['telefone', 'nif', 'email', 'loja_id', 'codigo'].some((k) => !vazio(c[k]));

/**
 * Procura, numa lista de clientes da empresa, quem tem o mesmo telefone ou NIF.
 * Devolve { cliente, conflito }: conflito = telefone de um cliente e NIF de outro.
 */
export function procurarCliente(clientes, { telefone, nif }, ignorarId = null) {
  const t = telefoneNorm(telefone);
  const n = nifNorm(nif);
  const achados = new Map();
  for (const c of clientes) {
    if (c.id === ignorarId) continue;
    if ((t && telefoneNorm(c.telefone) === t) || (n && nifNorm(c.nif) === n)) achados.set(c.id, c);
  }
  const lista = [...achados.values()];
  return { cliente: lista.length === 1 ? lista[0] : null, conflito: lista.length > 1 ? lista : null };
}
