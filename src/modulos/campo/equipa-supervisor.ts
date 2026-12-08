// Equipa do supervisor (réplica de gerirEquipeSupervisor/atualizar_membro do Base44): regras puras.
export const FUNCOES_MEMBRO = ['PROMOTOR', 'REPOSITOR'] as const;
export const ESTADOS_MEMBRO = ['ATIVO', 'INATIVO'] as const;
export interface MembroEquipa { id: string; empresa_id?: string | null; supervisor_id?: string | null; equipe_id?: string | null; funcao?: string | null }
export interface PedidoMembro { funcao?: string; status?: string; telefone?: string; loja?: string }
export type PlanoMembro = { ok: true; alteracoes: Record<string, string> } | { ok: false; estado: 400 | 404; erro: string };

// tipo-unknown: valor cru do pedido, só aceita texto
const limpar = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Equipa visível: gestão vê toda a empresa; supervisor só quem tem o seu perfil como supervisor ou está numa das suas equipas. */
export function equipaVisivel(membros: readonly MembroEquipa[], empresaId: string, gestao: boolean, supervisorId: string | null, equipesDele: readonly string[]): MembroEquipa[] {
  const daEmpresa = membros.filter((m) => m.empresa_id === empresaId);
  if (gestao) return daEmpresa;
  if (!supervisorId) return [];
  return daEmpresa.filter((m) => m.supervisor_id === supervisorId || (!!m.equipe_id && equipesDele.includes(m.equipe_id)));
}

/** Função, estado, telefone (≤ 40) e loja (≤ 180); membro fora da equipa visível = 404 (nunca revela que existe). */
export function planearAtualizacaoMembro(visivel: readonly MembroEquipa[], membroId: string, pedido: PedidoMembro): PlanoMembro {
  if (!membroId || membroId.length > 64 || !visivel.some((m) => m.id === membroId)) return { ok: false, estado: 404, erro: 'Recurso não disponível.' };
  const alteracoes: Record<string, string> = {};
  if (pedido.funcao !== undefined) {
    if (!(FUNCOES_MEMBRO as readonly string[]).includes(pedido.funcao)) return { ok: false, estado: 400, erro: 'Função inválida.' };
    alteracoes.funcao = pedido.funcao;
  }
  if (pedido.status !== undefined) {
    if (!(ESTADOS_MEMBRO as readonly string[]).includes(pedido.status)) return { ok: false, estado: 400, erro: 'Status inválido.' };
    alteracoes.status = pedido.status;
  }
  if (pedido.telefone !== undefined) alteracoes.telefone = limpar(pedido.telefone, 40);
  if (pedido.loja !== undefined) alteracoes.loja = limpar(pedido.loja, 180);
  return { ok: true, alteracoes };
}
