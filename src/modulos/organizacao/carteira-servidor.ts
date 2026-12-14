// Leitura da própria carteira pelo cliente (T33d, réplica de getMyWallet do Base44): só leitura, nunca grava.
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';

type Leitor = {
  store: { todos(recurso: string): Registro[] };
  registros: { exigir(usuario: Usuario, acao: string, recurso: string): void };
};
export class ErroCarteira extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}

type Campos = { [campo: string]: string | number | boolean | null | undefined };
const campos = (r: Registro): Campos => r as unknown as Campos; // tipo-unknown: o registo genérico não declara os campos de cada recurso

export type MinhaCarteira = {
  carteira: { id: string; cliente_id: string; cliente_nome: string; saldo_kz: number; estado: string; dias_restantes: number; taxa_diaria_kz: number; valor_mensal_kz: number } | null;
  movimentos: { id: string; tipo: string; estado: string; valor_kz: number; descricao: string; dia: string | null; criado_em: string }[];
};

const MAX_MOVIMENTOS = 30;

/**
 * Carteira da empresa do utilizador e os seus últimos movimentos. Exige `ler` carteiras (permissão configurável por função);
 * fora do administrador, só a carteira da própria empresa (o administrador indica `cliente_id`). Sem carteira → `carteira: null`.
 */
export function minhaCarteira(s: Leitor, usuario: Usuario, consulta: { cliente_id?: string } = {}): MinhaCarteira {
  s.registros.exigir(usuario, 'ler', 'carteiras_cliente');
  const clienteId = ehAdmin(usuario) ? (consulta.cliente_id ?? usuario.empresa_id) : usuario.empresa_id;
  if (!clienteId) throw new ErroCarteira(422, 'Indique o cliente (cliente_id).');
  const c = s.store.todos('carteiras_cliente').map(campos).find((r) => r.cliente_id === clienteId && !r.arquivado);
  if (!c) return { carteira: null, movimentos: [] };
  const movimentos = s.store.todos('transacoes_carteira').map(campos).filter((t) => t.carteira_id === c.id && !t.arquivado)
    .sort((a, b) => String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? ''))).slice(0, MAX_MOVIMENTOS)
    .map((t) => ({ id: String(t.id), tipo: String(t.tipo ?? ''), estado: String(t.estado ?? ''), valor_kz: Number(t.valor_kz) || 0, descricao: String(t.descricao ?? ''), dia: t.dia ? String(t.dia) : null, criado_em: String(t.criado_em ?? '') }));
  return {
    carteira: { id: String(c.id), cliente_id: String(c.cliente_id), cliente_nome: String(c.cliente_nome ?? ''), saldo_kz: Number(c.saldo_kz) || 0, estado: String(c.estado ?? ''),
      dias_restantes: Number(c.dias_restantes) || 0, taxa_diaria_kz: Number(c.taxa_diaria_kz) || 0, valor_mensal_kz: Number(c.valor_mensal_kz) || 0 },
    movimentos,
  };
}
