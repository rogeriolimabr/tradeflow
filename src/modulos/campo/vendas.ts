// Regras puras das vendas diárias (partilhadas com a interface e os testes).
import { vazio } from '../../nucleo/texto.ts';

/** Teto de uma linha de venda, como no Base44 (registrarVendaCampoSeguro). */
export const TETO_VENDA_KZ = 10_000_000;

/** Linha pronta a gravar: produto (catálogo ou nome) e quantidade maior que zero. */
// tipo-unknown: o corpo vem de fora; só se lê vazio/número
export function validarVenda(r: { produto_id?: unknown; produto_nome?: unknown; quantidade?: unknown }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (vazio(r.produto_id) && vazio(r.produto_nome)) erros.produto_id = 'Indique o produto (catálogo ou nome).';
  if (!(Number(r.quantidade) > 0)) erros.quantidade = 'A quantidade vendida tem de ser maior que zero.';
  return erros;
}
