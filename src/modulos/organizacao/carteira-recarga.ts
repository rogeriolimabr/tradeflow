// Pedido de recarga pelo cliente (T33g): o cliente indica o valor (e o comprovativo); nasce PENDENTE e só o administrador aprova (ação `aprovar`).
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { ErroCarteira } from './carteira-servidor.ts';

type Alvo = {
  store: { todos(recurso: string): Registro[] };
  registros: {
    exigir(usuario: Usuario, acao: string, recurso: string): void;
    criar(usuario: Usuario, recurso: string, valores: Record<string, string | number>, opcoes?: { porServico?: boolean }): Registro;
  };
};

export type PedidoRecarga = { valor_kz: number; comprovativo_url?: string | undefined; cliente_id?: string | undefined };
export type RecargaPedida = { movimento_id: string; carteira_id: string; valor_kz: number; estado: string };

/** Máximo de pedidos por aprovar na mesma carteira (trava contra pedidos repetidos). */
export const MAX_PENDENTES = 5;

/**
 * Cria uma recarga PENDENTE na carteira da empresa do utilizador (o administrador indica `cliente_id`). Exige `ler` carteiras;
 * a criação é do servidor, por isso o cliente não precisa de `criar` no recurso. O saldo NÃO muda aqui: só a aprovação o muda.
 */
export function pedirRecarga(s: Alvo, usuario: Usuario, pedido: PedidoRecarga): RecargaPedida {
  s.registros.exigir(usuario, 'ler', 'carteiras_cliente');
  if (!Number.isInteger(pedido.valor_kz) || pedido.valor_kz <= 0) throw new ErroCarteira(422, 'O valor da recarga tem de ser um número inteiro de Kz maior que zero.');
  const clienteId = ehAdmin(usuario) ? (pedido.cliente_id ?? usuario.empresa_id) : usuario.empresa_id;
  if (!clienteId) throw new ErroCarteira(422, 'Indique o cliente (cliente_id).');
  const carteira = s.store.todos('carteiras_cliente').find((r) => r.cliente_id === clienteId && !r.arquivado);
  if (!carteira) throw new ErroCarteira(404, 'O cliente ainda não tem carteira.');
  const pendentes = s.store.todos('transacoes_carteira').filter((t) => t.carteira_id === carteira.id && t.estado === 'PENDENTE' && !t.arquivado).length;
  if (pendentes >= MAX_PENDENTES) throw new ErroCarteira(409, `Já há ${pendentes} recargas por aprovar. Aguarde a aprovação antes de pedir outra.`);
  const valores: Record<string, string | number> = { carteira_id: String(carteira.id), valor_kz: pedido.valor_kz };
  if (pedido.comprovativo_url) valores.comprovativo_url = pedido.comprovativo_url;
  const m = s.registros.criar(usuario, 'transacoes_carteira', valores, { porServico: true });
  return { movimento_id: String(m.id), carteira_id: String(carteira.id), valor_kz: pedido.valor_kz, estado: String(m.estado) };
}
