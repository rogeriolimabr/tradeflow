// Regras puras de oliveAuditoriaEdicao.ts do Base44 (T58p): snapshot da auditoria de edição e decisão de publicar/recuperar.
export const ENTIDADES_AUDITADAS = ['Influencer', 'Campanha', 'Publicacao', 'Despesa'] as const;
export type EntidadeAuditada = (typeof ENTIDADES_AUDITADAS)[number];
export const LIMITE_BYTES_AUDITORIA = 16000;
export const PROTOCOLO_AUDITORIA = 2;

const TIPO_POR_ENTIDADE = { Influencer: 'INFLUENCER_EDITADO', Campanha: 'CAMPANHA_EDITADA', Publicacao: 'PUBLICACAO_EDITADA' } as const;

export type EntradaAuditoria = { request_id?: string; versao_edicao: number; mode?: string; motivo?: string };
export type SnapshotAuditoria = {
  protocolo: number; entidade: EntidadeAuditada; entidade_id: string;
  valores_anteriores: Record<string, unknown>; valores_novos: Record<string, unknown>; // tipo-unknown: valores de campo variados
  request_id: string; versao_anterior: number; versao_nova: number; tipo: string; motivo: string; is_teste?: boolean;
};
export class ErroAuditoria extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status; } }

/** Tipo do registo: despesa corrigida/editada conforme o modo; as outras entidades têm tipo fixo. */
export function tipoAuditoria(entidade: EntidadeAuditada, mode?: string): string {
  return entidade === 'Despesa' ? (mode === 'corrigir' ? 'DESPESA_CORRIGIDA' : 'DESPESA_EDITADA') : TIPO_POR_ENTIDADE[entidade];
}

/** Snapshot antes/depois só dos campos alterados (campo ausente no registo atual = null); versão +1; ≤ 16000 bytes, senão 400. */
export function prepararAuditoria(
  entidade: EntidadeAuditada, atual: { id: string; is_teste?: boolean } & Record<string, unknown>, // tipo-unknown: registo genérico
  x: EntradaAuditoria, campos: Readonly<Record<string, unknown>>, novoId: () => string, // tipo-unknown: valores de campo variados
): { info: SnapshotAuditoria; json: string } {
  const valores_anteriores: Record<string, unknown> = {}; // tipo-unknown: valores de campo variados
  const valores_novos: Record<string, unknown> = {}; // tipo-unknown: valores de campo variados
  for (const k of Object.keys(campos)) { valores_anteriores[k] = atual[k] === undefined ? null : atual[k]; valores_novos[k] = campos[k]; }
  const info: SnapshotAuditoria = {
    protocolo: PROTOCOLO_AUDITORIA, entidade, entidade_id: atual.id, valores_anteriores, valores_novos,
    request_id: x.request_id || novoId(), versao_anterior: x.versao_edicao, versao_nova: x.versao_edicao + 1,
    tipo: tipoAuditoria(entidade, x.mode), motivo: x.motivo || '', ...(typeof atual.is_teste === 'boolean' ? { is_teste: atual.is_teste } : {}),
  };
  const json = JSON.stringify(info);
  if (new TextEncoder().encode(json).length > LIMITE_BYTES_AUDITORIA) throw new ErroAuditoria('Alteração excede o limite de auditoria; reduza os textos antes de guardar', 400);
  return { info, json };
}

export type Operacao = { id: string; payload_json: string; auditoria_claim_token?: string | null };
export type DecisaoPublicacao =
  | { estado: 'manual'; motivo: string }
  | { estado: 'confirmada'; auditoria_id: string }
  | { estado: 'publicar'; info: SnapshotAuditoria };

/** Decide o que fazer com uma operação de edição pendente (nunca fabrica auditoria sem comprovativo de gravação). */
export function decidirPublicacao(p: Operacao, logsExistentes: readonly { id: string }[], pendentesDoRegisto: readonly string[] | undefined): DecisaoPublicacao {
  let info: SnapshotAuditoria;
  try { info = JSON.parse(p.payload_json) as SnapshotAuditoria; } catch { return { estado: 'manual', motivo: 'Snapshot inválido ou truncado' }; }
  if (!(ENTIDADES_AUDITADAS as readonly unknown[]).includes(info?.entidade) || info.protocolo !== PROTOCOLO_AUDITORIA) return { estado: 'manual', motivo: 'Auditoria legada sem comprovativo exato; não inferir pela data' }; // tipo-unknown: payload de operação lido de JSON
  if (logsExistentes.length > 1) return { estado: 'manual', motivo: 'Duplicação existente exige investigação' };
  const unico = logsExistentes[0];
  if (logsExistentes.length === 1 && unico) return { estado: 'confirmada', auditoria_id: unico.id };
  if (!pendentesDoRegisto?.includes(p.id)) return { estado: 'manual', motivo: 'Sem comprovativo de gravação; não fabricar auditoria' };
  if (p.auditoria_claim_token) return { estado: 'manual', motivo: 'Publicação interrompida ou em curso; sem retoma automática incerta' };
  return { estado: 'publicar', info };
}

/** Resumo do registo de auditoria; recuperada = reposta pela reconciliação (tipo ..._RECUPERADO). */
export function resumoAuditoria(info: SnapshotAuditoria, operacaoId: string, recuperada: boolean): { tipo: string; resumo: string } {
  return {
    tipo: recuperada ? `${info.entidade.toUpperCase()}_EDITADO_RECUPERADO` : info.tipo,
    resumo: `${recuperada ? 'Auditoria original recuperada. ' : 'Alteração registada. '}Operação ${operacaoId}${info.motivo ? ` | Motivo: ${info.motivo}` : ''}`,
  };
}
