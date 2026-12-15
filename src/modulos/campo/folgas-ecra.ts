/** Regras puras do ecrã das folgas da empresa (o servidor garante um registo por dia; isto só ordena a semana). */

export type FolgaEcra = { id: string; dia?: string | null; ativo?: boolean | null };

export const ORDEM_DIAS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM'] as const;
const NOMES: Record<string, string> = { SEG: 'Segunda', TER: 'Terça', QUA: 'Quarta', QUI: 'Quinta', SEX: 'Sexta', SAB: 'Sábado', DOM: 'Domingo' };

/** Dias de segunda a domingo; dia desconhecido vai para o fim. */
export function ordenarFolgas<T extends FolgaEcra>(folgas: readonly T[]): T[] {
  const pos = (f: FolgaEcra) => { const i = (ORDEM_DIAS as readonly string[]).indexOf(f.dia ?? ''); return i < 0 ? ORDEM_DIAS.length : i; };
  return [...folgas].sort((a, b) => pos(a) - pos(b));
}

export const nomeDoDia = (dia: string | null | undefined): string => NOMES[dia ?? ''] ?? (dia || 'Dia');

/** Texto curto: «Folgas: Sábado, Domingo» ou «Sem folgas coletivas» (só as ativas). */
export function resumoDeFolgas(folgas: readonly FolgaEcra[]): string {
  const ativas = ordenarFolgas(folgas.filter((f) => f.ativo !== false));
  return ativas.length ? `Folgas: ${ativas.map((f) => nomeDoDia(f.dia)).join(', ')}` : 'Sem folgas coletivas';
}
