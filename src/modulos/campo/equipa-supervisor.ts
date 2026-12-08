// Gestão da equipa pelo supervisor (réplica de gerirEquipeSupervisor do Base44): regras puras.
// Ações: atualizar_membro (função, estado, telefone, loja), salvar_rota (≤ 100 lojas da empresa) e remover_rota (desativa).
export const FUNCOES_EQUIPA = ['PROMOTOR', 'REPOSITOR'] as const;
export const ESTADOS_MEMBRO = ['ATIVO', 'INATIVO'] as const;
export const ESTADOS_ROTA = ['PLANEADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'ATRASADA'] as const;
export const MAX_LOJAS_ROTA = 100;
const TXT_MAX = 180;

// tipo-unknown: valor vindo do pedido, validado aqui
export interface PedidoMembro { funcao?: unknown; status?: unknown; telefone?: unknown; loja?: unknown }
export type ResultadoMembro =
  | { ok: true; alteracoes: { funcao?: string; status?: string; telefone?: string; loja?: string } }
  | { ok: false; erro: string };

// tipo-unknown: valor vindo do pedido, validado aqui
const limpar = (v: unknown, max = TXT_MAX): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** atualizar_membro: só funcão PROMOTOR/REPOSITOR e estado ATIVO/INATIVO; telefone ≤ 40 e loja ≤ 180 limpos; o resto fica como está. */
export function atualizarMembro(pedido: PedidoMembro): ResultadoMembro {
  const alteracoes: { funcao?: string; status?: string; telefone?: string; loja?: string } = {};
  if (pedido.funcao !== undefined) {
    // tipo-unknown: valor vindo do pedido, validado aqui
    if (!(FUNCOES_EQUIPA as readonly unknown[]).includes(pedido.funcao)) return { ok: false, erro: 'Função inválida.' };
    alteracoes.funcao = String(pedido.funcao);
  }
  if (pedido.status !== undefined) {
    // tipo-unknown: valor vindo do pedido, validado aqui
    if (!(ESTADOS_MEMBRO as readonly unknown[]).includes(pedido.status)) return { ok: false, erro: 'Estado inválido.' };
    alteracoes.status = String(pedido.status);
  }
  if (pedido.telefone !== undefined) alteracoes.telefone = limpar(pedido.telefone, 40);
  if (pedido.loja !== undefined) alteracoes.loja = limpar(pedido.loja);
  return { ok: true, alteracoes };
}

export interface MembroEquipa { id: string; empresa_id: string; funcao: string; supervisor_id?: string | null; equipa_id?: string | null }
export interface LojaRota { id: string; empresa_id: string; nome: string }
// tipo-unknown: valor vindo do pedido, validado aqui
export interface PedidoRota { colaborador_id?: unknown; lojas_ids?: unknown; status?: unknown; ativo?: unknown }
export interface ContextoSupervisor { empresa_id: string; admin: boolean; supervisor_id?: string | null; equipas_ids: readonly string[] }
export type ResultadoRota =
  | { ok: true; lojas_ids: string[]; lojas_nomes: string[]; status: string; ativo: boolean; supervisor_id: string; visitas_planeadas: number }
  | { ok: false; erro: string; negado?: boolean };

/**
 * salvar_rota: a pessoa é promotor/repositor da empresa e, para quem não é admin, da sua equipa; lojas sem repetidos,
 * todas da empresa, no máximo 100; estado fora da lista volta a PLANEADA; ativo só desliga com `false`.
 * Fora do âmbito responde «negado» (404 no Base44), sem dizer se existe.
 */
export function validarRota(
  pedido: PedidoRota,
  colaborador: MembroEquipa | undefined,
  lojas: readonly LojaRota[],
  ctx: ContextoSupervisor,
): ResultadoRota {
  const negar = (): ResultadoRota => ({ ok: false, erro: 'Recurso não disponível.', negado: true });
  if (!colaborador || colaborador.empresa_id !== ctx.empresa_id || !(FUNCOES_EQUIPA as readonly string[]).includes(colaborador.funcao)) return negar();
  if (!ctx.admin) {
    const dele = colaborador.supervisor_id === ctx.supervisor_id || (!!colaborador.equipa_id && ctx.equipas_ids.includes(colaborador.equipa_id));
    if (!dele) return negar();
  }
  // tipo-unknown: valor vindo do pedido, validado aqui
  const brutos = Array.isArray(pedido.lojas_ids) ? (pedido.lojas_ids as unknown[]).map((x) => limpar(x, 64)).filter(Boolean) : [];
  const ids = [...new Set(brutos)];
  if (ids.length > MAX_LOJAS_ROTA) return { ok: false, erro: `Máximo de ${MAX_LOJAS_ROTA} lojas por rota.` };
  const porId = new Map(lojas.map((l) => [l.id, l]));
  const sel = ids.map((id) => porId.get(id));
  if (sel.some((l) => !l || l.empresa_id !== ctx.empresa_id)) return negar();
  // tipo-unknown: valor vindo do pedido, validado aqui
  const status = (ESTADOS_ROTA as readonly unknown[]).includes(pedido.status) ? String(pedido.status) : 'PLANEADA';
  const supervisor_id = ctx.admin ? (colaborador.supervisor_id ?? '') : String(ctx.supervisor_id ?? '');
  return {
    ok: true, lojas_ids: ids, lojas_nomes: sel.map((l) => l?.nome ?? ''), status,
    ativo: pedido.ativo !== false, supervisor_id, visitas_planeadas: ids.length,
  };
}

/** remover_rota: só rotas da empresa e do âmbito do supervisor; desativa (não apaga). */
export function podeRemoverRota(
  rota: { empresa_id: string; supervisor_id?: string | null; colaborador_id?: string | null } | undefined,
  ctx: ContextoSupervisor,
  colaboradoresIds: readonly string[],
): boolean {
  if (!rota || rota.empresa_id !== ctx.empresa_id) return false;
  if (ctx.admin) return true;
  return rota.supervisor_id === ctx.supervisor_id || (!!rota.colaborador_id && colaboradoresIds.includes(rota.colaborador_id));
}

/** Equipa visível: gestão vê toda a empresa; supervisor só quem tem o seu perfil como supervisor ou está numa das suas equipas. */
export function equipaVisivel(membros: readonly MembroEquipa[], ctx: ContextoSupervisor): MembroEquipa[] {
  const daEmpresa = membros.filter((m) => m.empresa_id === ctx.empresa_id);
  if (ctx.admin) return daEmpresa;
  if (!ctx.supervisor_id) return [];
  return daEmpresa.filter((m) => m.supervisor_id === ctx.supervisor_id || (!!m.equipa_id && ctx.equipas_ids.includes(m.equipa_id)));
}
