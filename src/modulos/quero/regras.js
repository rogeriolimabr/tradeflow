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

/** Crédito só com condição em vigor "crédito permitido", prazo e limite positivos (como pedidoOlive do Base44). */
export function motivoSemCredito(condicao) {
  if (!condicao || condicao.modalidade !== 'CREDITO_PERMITIDO') return 'Crédito não permitido para este cliente: defina a condição de pagamento no CRM.';
  if (!(Number(condicao.prazo_dias) > 0) || !(Number(condicao.limite_credito) > 0)) return 'Condições de crédito incompletas (prazo e limite obrigatórios).';
  return null;
}

/** Limite de crédito: o que já está exposto + este pedido não pode passar do limite. */
export function excedeLimiteCredito(limite, exposto, totalPedidoKz) {
  return Number(exposto) + Number(totalPedidoKz) > Number(limite);
}

/** Em aberto de um pedido a crédito: total menos os pagamentos VALIDADOS (registados e estornados não contam), nunca abaixo de zero. */
export function emAbertoPedido(total, pagamentos) {
  const pago = pagamentos.filter((p) => p.status === 'VALIDADO').reduce((s, p) => s + (Number(p.valor) || 0), 0);
  return Math.max(0, Number(total ?? 0) - pago);
}

/** Quem decide pedidos enviados (aprovar/rejeitar): só gestão (como aprovar_pedido/rejeitar_pedido do Base44). */
export const PAPEIS_DECISAO_PEDIDO = ['admin', 'gestor'];
export const podeDecidirPedido = (usuario) => PAPEIS_DECISAO_PEDIDO.includes(usuario?.papel);

/** Estados que contam como crédito em aberto (APROVADO/PARCIAL no Base44, mais os confirmados daqui). */
export const ESTADOS_CREDITO_ABERTO = ['APROVADO', 'CONFIRMADO', 'EM_ENTREGA', 'PARCIAL'];

/** Vencimento do pedido aprovado: hoje + prazo da condição de crédito; sem crédito, a data do pedido (AAAA-MM-DD). */
export function vencimentoPedido(prazoDias, dataBase, hoje) {
  if (!(Number(prazoDias) > 0)) return String(dataBase).slice(0, 10);
  const d = new Date(`${String(hoje).slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(prazoDias));
  return d.toISOString().slice(0, 10);
}

/** Faltas de stock ao aprovar: necessário por produto contra o saldo conhecido menos o já reservado por outros aprovados. Saldo desconhecido (NULL) não bloqueia. */
export function faltasDeStock(necessario, saldos, reservado) {
  const faltas = [];
  for (const [produtoId, qtd] of necessario) {
    const saldo = saldos.get(produtoId);
    if (saldo === null || saldo === undefined) continue;
    const disponivel = Number(saldo) - Number(reservado.get(produtoId) ?? 0);
    if (disponivel < qtd) faltas.push({ produto_id: produtoId, necessario: qtd, disponivel });
  }
  return faltas;
}
