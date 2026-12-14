/** Regras puras das alocações de pessoas a ações (réplica de AlocacaoAcao e substituirEquipeCampo do app Campo). */

export const TIPOS_ALOCACAO = ['PROMOTORA', 'SUPERVISOR', 'COORDENADOR', 'GESTOR', 'RESPONSAVEL_AGENCIA'] as const;

// tipo-unknown: os campos vêm de registos genéricos e são comparados, nunca usados como texto
export interface VinculoAlocacao { id?: unknown; acao_id?: unknown; pessoa_tipo?: unknown; pessoa_id?: unknown; status?: unknown }

export interface ErroAlocacao { campo: string; mensagem: string }

/** Substituição de equipa: ação, vínculo atual ativo, substituto e motivo obrigatórios (400/404/409 do Base44 → erro de campo). */
export function erroSubstituicao(antigo: VinculoAlocacao | null, novo: VinculoAlocacao, motivo: string): ErroAlocacao | null {
  if (!motivo.trim()) return { campo: 'motivo_substituicao', mensagem: 'Indique o motivo da substituição.' };
  if (!antigo) return { campo: 'substitui_alocacao_id', mensagem: 'Vínculo ativo não encontrado.' };
  if (antigo.status !== 'ATIVA') return { campo: 'substitui_alocacao_id', mensagem: 'Vínculo ativo não encontrado.' };
  if (antigo.acao_id !== novo.acao_id) return { campo: 'substitui_alocacao_id', mensagem: 'O vínculo a substituir é de outra ação.' };
  if (antigo.pessoa_tipo !== novo.pessoa_tipo) return { campo: 'pessoa_tipo', mensagem: 'O substituto precisa ter a mesma função do vínculo atual.' };
  if (antigo.pessoa_id === novo.pessoa_id) return { campo: 'pessoa_id', mensagem: 'O substituto tem de ser outra pessoa.' };
  return null;
}

/** Uma pessoa só pode ter um vínculo ATIVO por ação. */
// tipo-unknown: o id vem de registos genéricos e só se compara
export function jaAtivaNaAcao(vinculos: readonly VinculoAlocacao[], novo: VinculoAlocacao, ignorarId?: unknown): boolean {
  return novo.status === 'ATIVA' && vinculos.some((v) => v.id !== ignorarId && v.status === 'ATIVA' && v.acao_id === novo.acao_id && v.pessoa_id === novo.pessoa_id);
}

/** Substituição por abandono (réplica de substituirEquipeCampo): a promotora desistiu e não regressou. */
export function erroAbandono(abandono: boolean, substitui: boolean, tipo: string): string | null {
  if (!abandono) return null;
  if (!substitui) return 'O abandono só se regista numa substituição.';
  if (tipo !== 'PROMOTORA') return 'O abandono aplica-se só a promotoras (fecho de presença e cupões).';
  return null;
}
export const justificativaAbandono = (motivo: string): string => `Abandono — promotora não regressou (substituição por abandono). ${motivo}`;
export const motivoPerdaAbandono = (motivo: string): string => `Abandono — cupons físicos não devolvidos. ${motivo}`;
