// Carteira do cliente (réplica de recarregarWallet, aprovarRecarga e debitoDiarioWallets do Base44): regras puras, sem acesso a dados.
// A permissão (gerir carteiras) é decidida pelo chamador e chega como booleano; aqui não há nomes de funções.
// Valores em Kz inteiros. O saldo pode ficar negativo (devedor): nunca se arredonda para 0.

export type EstadoCarteira = 'ativo' | 'aviso' | 'bloqueado';
export type Carteira = {
  saldo: number; queima_diaria: number; valor_mensal: number; dias_restantes: number; estado: EstadoCarteira;
  ultima_recarga_em: string | null; ultima_recarga_valor: number; total_recarregado: number; total_debitado: number;
};
export type TipoTransacao = 'recarga' | 'debito_diario';
export type EstadoTransacao = 'pendente' | 'confirmado';
export type Transacao = {
  tipo: TipoTransacao; valor: number; descricao: string; saldo_depois: number; estado: EstadoTransacao; comprovativo_url: string;
};

export class ErroCarteira extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.name = 'ErroCarteira'; this.status = status; }
}

/** Dia (AAAA-MM-DD) em hora de Luanda (UTC+1). */
export function diaLuanda(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) throw new ErroCarteira(400, 'Data inválida');
  return new Date(t + 3600000).toISOString().slice(0, 10);
}

/** Queima diária = valor mensal dos contratos ativos / 30, em Kz inteiro. */
export function queimaDiaria(valorMensal: number): number { return Math.round(valorMensal / 30); }

/** Dias que o saldo cobre; sem queima fica 0. Sem limitar ao zero: saldo negativo dá dias negativos. */
export function diasRestantes(saldo: number, queima: number): number { return queima > 0 ? Math.floor(saldo / queima) : 0; }

/** Estado depois de um débito: saldo ≤ 0 bloqueia; abaixo de 20 % do valor mensal avisa. */
export function estadoPorSaldo(saldo: number, valorMensal: number): EstadoCarteira {
  if (saldo <= 0) return 'bloqueado';
  return saldo < valorMensal * 0.2 ? 'aviso' : 'ativo';
}

// tipo-unknown: o valor vem do corpo do pedido, ainda não validado
function validarValor(valor: unknown): number {
  const v = Number(valor);
  if (!Number.isFinite(v) || v <= 0) throw new ErroCarteira(400, 'Valor inválido');
  return Math.round(v);
}

function creditar(c: Carteira, valor: number, agora: string): Carteira {
  const saldo = c.saldo + valor;
  return {
    ...c, saldo, estado: 'ativo', ultima_recarga_em: agora, ultima_recarga_valor: valor,
    total_recarregado: c.total_recarregado + valor, dias_restantes: c.queima_diaria > 0 ? diasRestantes(saldo, c.queima_diaria) : c.dias_restantes,
  };
}

/** Recarga: só quem gere carteiras; valor > 0. Pendente guarda a transação sem mexer no saldo; confirmada credita já. */
// tipo-unknown: o valor vem do corpo do pedido, ainda não validado
export function recarregar(c: Carteira, p: { valor: unknown; descricao?: string; comprovativo_url?: string; pendente?: boolean }, podeGerir: boolean, agora: string): { carteira: Carteira; transacao: Transacao } {
  if (!podeGerir) throw new ErroCarteira(403, 'Sem permissão para recarregar carteiras');
  const valor = validarValor(p.valor);
  const pendente = !!p.pendente;
  const carteira = pendente ? c : creditar(c, valor, agora);
  const transacao: Transacao = {
    tipo: 'recarga', valor, estado: pendente ? 'pendente' : 'confirmado', comprovativo_url: p.comprovativo_url ?? '',
    descricao: p.descricao?.trim() || `Recarga de ${valor.toLocaleString('pt-AO')} Kz`, saldo_depois: carteira.saldo,
  };
  return { carteira, transacao };
}

/** Aprovar recarga pendente: só quem gere; tem de ser recarga e estar pendente (já processada = 409); credita e reativa. */
export function aprovarRecarga(c: Carteira, t: Transacao, podeGerir: boolean, agora: string): { carteira: Carteira; transacao: Transacao } {
  if (!podeGerir) throw new ErroCarteira(403, 'Sem permissão para aprovar recargas');
  if (t.tipo !== 'recarga') throw new ErroCarteira(400, 'Transação não é recarga');
  if (t.estado === 'confirmado') throw new ErroCarteira(409, 'Transação já foi processada');
  const carteira = creditar(c, t.valor, agora);
  return { carteira, transacao: { ...t, estado: 'confirmado', saldo_depois: carteira.saldo } };
}

/** Carteira nova do primeiro mês pré-pago: saldo = valor mensal, 30 dias, sem débito nesse dia. */
export function carteiraInicial(valorMensal: number, agora: string): { carteira: Carteira; transacao: Transacao } {
  const mensal = Math.round(valorMensal);
  const carteira: Carteira = {
    saldo: mensal, queima_diaria: queimaDiaria(mensal), valor_mensal: mensal, dias_restantes: 30, estado: 'ativo',
    ultima_recarga_em: agora, ultima_recarga_valor: mensal, total_recarregado: mensal, total_debitado: 0,
  };
  return { carteira, transacao: { tipo: 'recarga', valor: mensal, descricao: 'Recarga inicial (primeiro mês pré-pago)', saldo_depois: mensal, estado: 'confirmado', comprovativo_url: '' } };
}

/** Descrição fixa do débito do dia: é a chave de idempotência (um débito por cliente e dia). */
export function descricaoDebito(dia: string): string { return `Débito diário (${dia})`; }

/** Débito do dia. `null` = nada a fazer (já debitado hoje, ou já bloqueada e sem saldo). */
export function debitarDia(c: Carteira, valorMensal: number, dia: string, debitosDoDia: readonly string[]): { carteira: Carteira; transacao: Transacao } | null {
  if (debitosDoDia.includes(descricaoDebito(dia))) return null;
  if (c.estado === 'bloqueado' && c.saldo <= 0) return null;
  const mensal = Math.round(valorMensal);
  const queima = queimaDiaria(mensal);
  const saldo = c.saldo - queima;
  const carteira: Carteira = {
    ...c, saldo, queima_diaria: queima, valor_mensal: mensal, total_debitado: c.total_debitado + queima,
    estado: estadoPorSaldo(saldo, mensal), dias_restantes: diasRestantes(saldo, queima),
  };
  return { carteira, transacao: { tipo: 'debito_diario', valor: queima, descricao: descricaoDebito(dia), saldo_depois: saldo, estado: 'confirmado', comprovativo_url: '' } };
}

/** Botão do pânico: carteira bloqueada impede o pedido. Sem carteira não há bloqueio (o Base44 só bloqueia com estado «bloqueado»). */
export function panicoPermitido(c: Pick<Carteira, 'estado'> | null): boolean { return c?.estado !== 'bloqueado'; }
