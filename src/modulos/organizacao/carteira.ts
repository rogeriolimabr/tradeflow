// Carteira pré-paga (T33a): regras puras da Wallet do Base44 (debitoDiarioWallets, recarregarWallet, aprovarRecarga).
// Valores em Kz inteiros. O saldo pode ficar NEGATIVO (devedor): nunca se arredonda para 0 (P0 do Base44).

export type EstadoCarteira = 'ativo' | 'aviso' | 'bloqueado';
export type Carteira = { saldo: number; total_recarregado: number; total_debitado: number; taxa_diaria: number; valor_mensal: number; dias_restantes: number; estado: EstadoCarteira };

/** Débito diário = mensalidade dos contratos ativos ÷ 30, arredondado. */
export const taxaDiaria = (mensal: number): number => Math.round(mensal / 30);

/** Bloqueado com saldo ≤ 0; aviso abaixo de 20 % da mensalidade; senão ativo. */
export function estadoDaCarteira(saldo: number, mensal: number): EstadoCarteira {
  if (saldo <= 0) return 'bloqueado';
  return saldo < mensal * 0.2 ? 'aviso' : 'ativo';
}

/** Dias que o saldo ainda cobre (negativo se devedor); 0 sem taxa. */
export const diasRestantes = (saldo: number, taxa: number): number => (taxa > 0 ? Math.floor(saldo / taxa) : 0);

/** Soma a mensalidade dos contratos ATIVOS por cliente (contratos sem cliente ou inativos ficam de fora; valor inválido conta 0). */
export function mensalPorCliente(contratos: { cliente_id?: string | null; status?: string | null; valor_mensal?: number | null }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of contratos) {
    if (!c.cliente_id || String(c.status ?? '').toUpperCase() !== 'ATIVO') continue;
    const v = Number(c.valor_mensal);
    m.set(c.cliente_id, (m.get(c.cliente_id) ?? 0) + (Number.isFinite(v) ? v : 0));
  }
  return m;
}

const refrescar = (c: Carteira): Carteira => ({ ...c, estado: estadoDaCarteira(c.saldo, c.valor_mensal), dias_restantes: diasRestantes(c.saldo, c.taxa_diaria) });

/** Carteira nova do primeiro mês pré-pago: saldo = 1 mensalidade, nada debitado (não se debita no 1.º dia). */
export function carteiraInicial(mensal: number): Carteira {
  return refrescar({ saldo: mensal, total_recarregado: mensal, total_debitado: 0, taxa_diaria: taxaDiaria(mensal), valor_mensal: mensal, dias_restantes: 30, estado: 'ativo' });
}

/**
 * Débito de um dia. Devolve `null` (nada a fazer) se a carteira já está bloqueada e sem saldo ou se esse dia já foi debitado
 * (idempotência: `diaJaDebitado`). Atualiza taxa e mensalidade com os contratos de hoje.
 */
export function debitarDia(c: Carteira, mensal: number, diaJaDebitado: boolean): { carteira: Carteira; valor: number } | null {
  if (diaJaDebitado) return null;
  if (c.estado === 'bloqueado' && c.saldo <= 0) return null;
  const valor = taxaDiaria(mensal);
  return { valor, carteira: refrescar({ ...c, saldo: c.saldo - valor, total_debitado: c.total_debitado + valor, taxa_diaria: valor, valor_mensal: mensal }) };
}

/** Recarga confirmada: soma ao saldo e ao total recarregado; o estado segue o saldo (não fica "ativo" se continua devedor). */
export function recarregar(c: Carteira, valor: number): Carteira {
  if (!Number.isInteger(valor) || valor <= 0) throw new RangeError('Valor inválido');
  return refrescar({ ...c, saldo: c.saldo + valor, total_recarregado: c.total_recarregado + valor });
}
