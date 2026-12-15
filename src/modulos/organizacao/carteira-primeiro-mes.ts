// Carteira automática do 1.º mês (T33f, réplica de criarWalletInicial do Base44): cliente com contratos ATIVOS e sem carteira
// recebe uma carteira com saldo = 1 mensalidade (recarga confirmada pelo servidor). Idempotente: se já existe carteira, não faz nada.
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { mensalPorCliente } from './carteira.ts';
import { ErroCarteira } from './carteira-servidor.ts';

type Alvo = {
  store: { todos(recurso: string): Registro[] };
  registros: {
    criar(usuario: Usuario, recurso: string, valores: Record<string, string | number>): Registro;
    executarAcao(usuario: Usuario, recurso: string, id: string, acao: string): unknown; // tipo-unknown: devolução genérica da ação
  };
};

export type PrimeiroMes = { criada: boolean; carteira_id: string | null; saldo_kz: number; motivo?: string };

/** Só o administrador. Sem contratos ativos com mensalidade → 409 (nunca se inventa valor). Já existe carteira (mesmo arquivada) → `criada: false`. */
export function abrirCarteiraPrimeiroMes(s: Alvo, usuario: Usuario, clienteId: string): PrimeiroMes {
  if (!ehAdmin(usuario)) throw new ErroCarteira(403, 'Só o administrador abre a carteira do 1.º mês.');
  if (!clienteId) throw new ErroCarteira(422, 'Indique o cliente (cliente_id).');
  const existente = s.store.todos('carteiras_cliente').find((c) => c.cliente_id === clienteId);
  const mensal = mensalPorCliente(s.store.todos('contratos').filter((c) => !c.arquivado) as { cliente_id?: string | null; status?: string | null; valor_mensal?: number | null }[]).get(clienteId) ?? 0; // tipo-unknown: registo genérico de contrato
  if (existente) {
    // #298: carteira criada mas sem saldo nem movimentos (falha a meio dos três passos) → completa a recarga no reenvio.
    const semMovimentos = !s.store.todos('transacoes_carteira').some((m) => m.carteira_id === existente.id);
    if ((Number(existente.saldo_kz) || 0) === 0 && semMovimentos && mensal > 0) {
      recarregar(s, usuario, String(existente.id), mensal);
      return { criada: false, carteira_id: String(existente.id), saldo_kz: mensal, motivo: 'Recarga do 1.º mês completada (a carteira ficara sem saldo).' };
    }
    return { criada: false, carteira_id: String(existente.id), saldo_kz: Number(existente.saldo_kz) || 0, motivo: 'O cliente já tem carteira.' };
  }
  if (mensal <= 0) throw new ErroCarteira(409, 'O cliente não tem contratos ativos com mensalidade.');
  const c = s.registros.criar(usuario, 'carteiras_cliente', { cliente_id: clienteId });
  recarregar(s, usuario, String(c.id), mensal);
  return { criada: true, carteira_id: String(c.id), saldo_kz: mensal };
}

function recarregar(s: Alvo, usuario: Usuario, carteiraId: string, mensal: number): void {
  const m = s.registros.criar(usuario, 'transacoes_carteira', { carteira_id: carteiraId, valor_kz: mensal, descricao: '1.º mês pré-pago (carteira automática)' });
  s.registros.executarAcao(usuario, 'transacoes_carteira', String(m.id), 'aprovar');
}
