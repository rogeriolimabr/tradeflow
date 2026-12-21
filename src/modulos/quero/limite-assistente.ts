/**
 * Limite diário do assistente (réplica de consumirLimiteAssistente / verificarLimiteAssistente do Base44), só regras puras.
 * Contador por utilizador + dia + tipo; PERGUNTA e TTS têm contadores separados; registo antigo sem tipo conta como PERGUNTA.
 * O dia é o dia UTC da data ISO (como no Base44). O contador atómico em armazenamento fica para quando houver recurso/IA (TIA).
 */

export class ErroLimiteAssistente extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

export const TIPOS_USO_ASSISTENTE = ['PERGUNTA', 'TTS'] as const;
export type TipoUsoAssistente = (typeof TIPOS_USO_ASSISTENTE)[number];
export const LIMITE_DIARIO_ASSISTENTE = 3;

export type RegistoUso = { user_id: string; dia: string; count: number; tipo?: string | null };
export type ResultadoLimite = { limite: boolean; restam: number; dia: string };

export function diaDoUso(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new ErroLimiteAssistente('Data inválida', 400);
  return new Date(t).toISOString().slice(0, 10);
}

export function validarTipoUso(tipo: string): TipoUsoAssistente {
  if (!(TIPOS_USO_ASSISTENTE as readonly string[]).includes(tipo)) throw new ErroLimiteAssistente('Tipo de uso inválido', 400);
  return tipo as TipoUsoAssistente;
}

/** O registo do dia que pertence a este tipo (sem tipo = PERGUNTA). */
export function registoDoTipo(registos: readonly RegistoUso[], utilizador: string, dia: string, tipo: TipoUsoAssistente): RegistoUso | undefined {
  return registos.find((r) => r.user_id === utilizador && r.dia === dia
    && (tipo === 'PERGUNTA' ? !r.tipo || r.tipo === 'PERGUNTA' : r.tipo === tipo));
}

/** Decide e devolve o novo contador: no limite recusa sem contar; senão conta +1. */
export function consumirLimite(registos: readonly RegistoUso[], utilizador: string, agora: string, tipo: TipoUsoAssistente, limite = LIMITE_DIARIO_ASSISTENTE): ResultadoLimite & { novoCount: number } {
  if (!Number.isInteger(limite) || limite < 0) throw new ErroLimiteAssistente('Limite inválido', 400);
  const dia = diaDoUso(agora);
  const atual = Math.max(0, Math.trunc(registoDoTipo(registos, utilizador, dia, tipo)?.count ?? 0));
  if (atual >= limite) return { limite: true, restam: 0, dia, novoCount: atual };
  return { limite: false, restam: limite - (atual + 1), dia, novoCount: atual + 1 };
}
