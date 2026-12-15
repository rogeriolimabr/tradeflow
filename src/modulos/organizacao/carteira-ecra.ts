/** Regras puras do ecrã da carteira do cliente (o servidor decide saldo e estado; isto só orienta a apresentação). */
export type MovimentoEcra = { tipo: string; estado: string; valor_kz: number };

export const ESTADO_CARTEIRA: Record<string, { rotulo: string; cor: 'verde' | 'amarelo' | 'vermelho' | 'cinza'; aviso: string | null }> = {
  ativo: { rotulo: 'Ativa', cor: 'verde', aviso: null },
  aviso: { rotulo: 'Saldo baixo', cor: 'amarelo', aviso: 'O saldo está a acabar. Peça uma recarga para evitar o bloqueio.' },
  bloqueado: { rotulo: 'Bloqueada', cor: 'vermelho', aviso: 'A carteira está bloqueada (sem saldo). Peça uma recarga para voltar a usar o serviço.' },
};

export function estadoCarteira(estado: string) {
  return ESTADO_CARTEIRA[estado] ?? { rotulo: estado || 'Desconhecido', cor: 'cinza' as const, aviso: null };
}

/** Valor digitado → Kz inteiro > 0, ou null (vazio, texto, decimais, zero ou negativo). Aceita espaços entre milhares. */
export function lerValorRecarga(texto: string): number | null {
  const limpo = texto.replace(/\s/g, '');
  if (!/^\d{1,12}$/.test(limpo)) return null;
  const n = Number(limpo);
  return Number.isSafeInteger(n) && n > 0 && n <= 100000000000 ? n : null;
}

/** Sinal e texto do movimento: recarga confirmada soma, débito subtrai, recarga pendente ainda não conta no saldo. */
export function sinalMovimento(m: MovimentoEcra): { sinal: '+' | '-' | ''; conta: boolean; rotulo: string } {
  if (m.tipo === 'DEBITO_DIARIO') return { sinal: '-', conta: true, rotulo: 'Débito diário' };
  if (m.estado === 'PENDENTE') return { sinal: '', conta: false, rotulo: 'Recarga por aprovar' };
  return { sinal: '+', conta: true, rotulo: 'Recarga' };
}

/** Quantas recargas estão por aprovar (para avisar o cliente). */
export const recargasPendentes = (ms: MovimentoEcra[]): number => ms.filter((m) => m.tipo === 'RECARGA' && m.estado === 'PENDENTE').length;

/** Corpo do pedido de recarga (T33): valor em Kz e, se houver, o comprovativo (foto já enviada); vazio ou longo demais não segue. */
export function corpoPedidoRecarga(kz: number, comprovativo: string): { valor_kz: number; comprovativo_url?: string } {
  const c = comprovativo.trim();
  return c !== '' && c.length <= 300 ? { valor_kz: kz, comprovativo_url: c } : { valor_kz: kz };
}
