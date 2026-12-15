/** Regras puras do ecrã de cancelamento em lote e reconciliação de anulações (o servidor decide tudo; isto só valida o formulário). */
export const MOTIVO_MINIMO = 5;
export const LIMITE_OMISSAO = 6;
export const LIMITE_MAXIMO_LOTE = 20;

export type CorpoPrever = { modo: 'prever'; ambiente_teste: boolean };
export type CorpoLote = { modo: 'lote'; ambiente_teste: boolean; motivo: string; request_id: string; limite: number };
export type CorpoReconciliarExecutar = { modo: 'executar'; ambiente_teste: boolean; motivo: string; request_id: string };
export type Resultado<T> = { ok: true; corpo: T } | { ok: false; erro: string };

export const corpoPrever = (ambienteTeste: boolean): CorpoPrever => ({ modo: 'prever', ambiente_teste: ambienteTeste });

function motivoValido(motivo: string): string | null {
  const m = motivo.trim();
  return m.length >= MOTIVO_MINIMO ? m : null;
}

/** Limite por chamada: vazio = omissão do servidor (6); só inteiros de 1 a 20. */
export function lerLimite(texto: string): number | null {
  const t = texto.trim();
  if (t === '') return LIMITE_OMISSAO;
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= LIMITE_MAXIMO_LOTE ? n : null;
}

export function montarCancelamentoLote(f: { ambiente_teste: boolean; motivo: string; limite: string; request_id: string }): Resultado<CorpoLote> {
  const motivo = motivoValido(f.motivo);
  if (!motivo) return { ok: false, erro: `Indique o motivo (pelo menos ${MOTIVO_MINIMO} letras).` };
  const limite = lerLimite(f.limite);
  if (limite === null) return { ok: false, erro: `O limite por chamada é um número inteiro de 1 a ${LIMITE_MAXIMO_LOTE}.` };
  return { ok: true, corpo: { modo: 'lote', ambiente_teste: f.ambiente_teste, motivo, request_id: f.request_id, limite } };
}

export function montarReconciliacao(f: { ambiente_teste: boolean; motivo: string; request_id: string }): Resultado<CorpoReconciliarExecutar> {
  const motivo = motivoValido(f.motivo);
  if (!motivo) return { ok: false, erro: `Indique o motivo (pelo menos ${MOTIVO_MINIMO} letras).` };
  return { ok: true, corpo: { modo: 'executar', ambiente_teste: f.ambiente_teste, motivo, request_id: f.request_id } };
}

/** Frase de resumo do resultado de um lote; `restantes` > 0 pede para repetir a chamada (mesmo request_id não repete as já anuladas). */
export function resumoLote(r: { resumo?: { canceladas?: number; nao_elegiveis?: number; falhadas?: number }; restantes?: number }): string {
  const s = r.resumo ?? {};
  const partes = [`${s.canceladas ?? 0} cancelada(s)`];
  if (s.nao_elegiveis) partes.push(`${s.nao_elegiveis} já não elegível(is)`);
  if (s.falhadas) partes.push(`${s.falhadas} com erro`);
  const resto = r.restantes ?? 0;
  return resto > 0 ? `${partes.join(', ')}. Faltam ${resto}: repita para continuar.` : `${partes.join(', ')}.`;
}
