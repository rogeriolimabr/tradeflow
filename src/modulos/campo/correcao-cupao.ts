// Regras puras do pedido de correção de número de cupão (réplica de PedidoCorrecaoCupao / campanhaVouchers do Base44). Não lê nem grava nada.

export const MOTIVOS_CORRECAO = ['NUMERO_ILEGIVEL', 'CUPOM_DANIFICADO', 'ENGANO_COPIAR', 'OUTRO'] as const;
export type MotivoCorrecao = (typeof MOTIVOS_CORRECAO)[number];

/** Nome da loja para comparar (sem acentos, maiúsculas nem espaços a mais), como normLoja do Base44. */
export function normLoja(nome: string | null | undefined): string {
  return (nome ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Validação do pedido (pedir_revisao_numero): motivo válido (OUTRO exige detalhe), cada número com 5 dígitos (o novo pode ficar vazio), loja indicada. */
export function errosPedidoCorrecao(o: { motivo: string | null | undefined; detalhe: string | null | undefined; numeroAnterior: string | null | undefined; numeroNovo: string | null | undefined; loja: string | null | undefined }): Record<string, string> {
  const e: Record<string, string> = {};
  const motivo = (o.motivo ?? '').trim().toUpperCase();
  if (!motivo) e.motivo = 'Escreva o motivo.';
  else if (!(MOTIVOS_CORRECAO as readonly string[]).includes(motivo)) e.motivo = 'Motivo inválido.';
  else if (motivo === 'OUTRO' && !(o.detalhe ?? '').trim()) e.detalhe = 'Escreva o motivo.';
  if (!/^\d{5}$/.test((o.numeroAnterior ?? '').trim())) e.numero_anterior = 'Cada número tem de ter 5 dígitos.';
  const novo = (o.numeroNovo ?? '').trim();
  if (novo && !/^\d{5}$/.test(novo)) e.numero_novo = 'Cada número tem de ter 5 dígitos.';
  const loja = (o.loja ?? '').trim();
  if (!loja || loja.length > 200) e.loja_nome = 'Confirme a loja do pedido.';
  return e;
}

/** A loja do pedido tem de estar entre as lojas (ponto principal) das alocações ativas da pessoa na ação. */
export function lojaAtribuida(loja: string, pontosPrincipais: Array<string | null | undefined>): boolean {
  const alvo = normLoja(loja);
  return alvo !== '' && pontosPrincipais.some((p) => normLoja(p) === alvo);
}

/** Decidir o pedido (decidir_pedido_correcao): só a supervisão, uma só vez. */
export function erroDecidirCorrecao(o: { veEquipa: boolean; estado: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Acesso negado — só supervisor ou dono.' };
  if (o.estado !== 'PENDENTE') return { status: 409, erro: 'Pedido já decidido.' };
  return null;
}

/**
 * Aprovar um pedido ligado a uma troca (decidir_pedido_correcao do Base44): o número anterior tem de ainda estar na troca (senão já foi corrigido → 409),
 * o novo tem de existir (5 dígitos), não repetir outro número da troca nem de outra troca não anulada da ação (409). Troca anulada não se corrige.
 * Devolve os números novos (mesma posição) e a entrada de histórico de→para; nada se apaga.
 */
export function aplicarPedidoNaTroca(o: { estadoTroca: string; numerosAtuais: string | null | undefined; numeroAnterior: string; numeroNovo: string | null | undefined;
  usadosPorOutros: Iterable<string>; motivo: string; por: string; em: string }):
  { status: number; erro: string } | { numeros: string; historico: { campo: 'voucher_numero'; de: string; para: string; motivo: string; por: string; em: string } } {
  if (o.estadoTroca === 'ANULADA') return { status: 409, erro: 'Troca anulada, não pode ser corrigida.' };
  const atuais = (o.numerosAtuais ?? '').split(',').map((n) => n.trim()).filter(Boolean);
  const idx = atuais.indexOf(o.numeroAnterior);
  if (idx === -1) return { status: 409, erro: 'Número anterior não encontrado na troca. Já pode ter sido corrigido.' };
  const novo = (o.numeroNovo ?? '').trim();
  if (!/^\d{5}$/.test(novo)) return { status: 422, erro: 'O pedido não traz o número novo (5 dígitos): recuse-o ou peça outro.' };
  if (atuais.includes(novo) || new Set(o.usadosPorOutros).has(novo)) return { status: 409, erro: `Número ${novo} já usado numa troca da ação.` };
  const numeros = atuais.map((n, i) => (i === idx ? novo : n)).join(',');
  return { numeros, historico: { campo: 'voucher_numero', de: atuais.join(','), para: numeros, motivo: o.motivo.slice(0, 500), por: o.por, em: o.em } };
}
