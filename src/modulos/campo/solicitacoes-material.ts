// Regras puras dos pedidos de material (réplica de SolicitacaoMaterial / gerirMateriaisCampo do Base44). Não lê nem grava nada.

export const ESTADOS_SOLICITACAO = ['PENDENTE', 'APROVADO', 'REJEITADO', 'ATENDIDO'] as const;
export type EstadoSolicitacao = (typeof ESTADOS_SOLICITACAO)[number];

/** Material obrigatório (≤200), quantidade maior que zero, motivo ≤500. Devolve erros por campo. */
export function errosSolicitacao(p: { material: string | null | undefined; quantidade: number | null | undefined; motivo: string | null | undefined }): Record<string, string> {
  const e: Record<string, string> = {};
  const m = (p.material ?? '').trim();
  if (!m) e.material_nome = 'Indica o material.';
  else if (m.length > 200) e.material_nome = 'Máximo 200 caracteres.';
  if (!(typeof p.quantidade === 'number' && Number.isFinite(p.quantidade) && p.quantidade > 0)) e.quantidade = 'A quantidade tem de ser maior que zero.';
  if ((p.motivo ?? '').trim().length > 500) e.motivo = 'Máximo 500 caracteres.';
  return e;
}

/** Transições permitidas, só para a supervisão: pendente → aprovado/rejeitado; aprovado → atendido. */
export function erroDecidirSolicitacao(p: { veEquipa: boolean; estado: string; para: 'APROVADO' | 'REJEITADO' | 'ATENDIDO' }): { status: number; erro: string } | null {
  if (!p.veEquipa) return { status: 403, erro: 'Só a equipa de supervisão decide.' };
  if (p.para === 'ATENDIDO') return p.estado === 'APROVADO' ? null : { status: 409, erro: 'Só se atende um pedido aprovado.' };
  return p.estado === 'PENDENTE' ? null : { status: 409, erro: 'O pedido já foi decidido.' };
}
