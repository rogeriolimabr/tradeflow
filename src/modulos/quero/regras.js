// Regras puras do QUERO.
import { vazio } from '../../nucleo/texto.ts';

/** Total de um pedido: NULL se alguma linha não tiver quantidade ou preço (nunca se assume zero). */
export function totalPedido(itens) {
  if (!itens.length || itens.some((i) => vazio(i.quantidade) || vazio(i.preco_unitario_kz))) return null;
  return Math.round(itens.reduce((s, i) => s + i.quantidade * i.preco_unitario_kz - Number(i.desconto_kz ?? 0), 0) * 100) / 100;
}

/** O que falta para confirmar (lista de mensagens; vazia = pode confirmar). */
export function faltasParaConfirmar(itens) {
  if (!itens.length) return ['O pedido não tem produtos.'];
  const f = [];
  if (itens.some((i) => vazio(i.quantidade))) f.push('Há produtos sem quantidade.');
  if (itens.some((i) => vazio(i.preco_unitario_kz))) f.push('Há produtos sem preço.');
  return f;
}
