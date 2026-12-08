// Regras puras do roteiro (réplica de Roteiro.jsx do Base44): estado de cada dia e cumprimento.

export type DiaSemana = 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB' | 'DOM';
export type EstadoDia = 'FOLGA' | 'SEM_ROTEIRO' | 'COM_ROTEIRO';
export type EstadoLoja = 'VISITADA' | 'NAO_VISITADA';
export type Cumprimento =
  | { tipo: 'FOLGA' | 'SEM_ROTEIRO'; previsto: 0; realizado: 0; percentagem: null }
  | { tipo: 'ROTA'; previsto: number; realizado: number; percentagem: number };

/** Estado do dia: folga coletiva vence; sem rota ativa = SEM_ROTEIRO (nunca 0 % nem 100 %). */
export function estadoDoDia(folga: boolean, lojasPrevistas: number): EstadoDia {
  if (folga) return 'FOLGA';
  return lojasPrevistas > 0 ? 'COM_ROTEIRO' : 'SEM_ROTEIRO';
}

/** Loja prevista: visitada se houver visita concluída (com saída) nela; senão não visitada. */
export function estadoDaLoja(visitaConcluida: boolean): EstadoLoja {
  return visitaConcluida ? 'VISITADA' : 'NAO_VISITADA';
}

/** Cumprimento do dia. Folga e sem roteiro não têm percentagem. */
export function cumprimentoDoDia(folga: boolean, previsto: number, realizado: number): Cumprimento {
  if (folga) return { tipo: 'FOLGA', previsto: 0, realizado: 0, percentagem: null };
  if (previsto <= 0) return { tipo: 'SEM_ROTEIRO', previsto: 0, realizado: 0, percentagem: null };
  const feitas = Math.min(Math.max(realizado, 0), previsto);
  return { tipo: 'ROTA', previsto, realizado: feitas, percentagem: Math.round((feitas / previsto) * 100) };
}

/** Funções que têm roteiro no Base44 (repositor, promotor, supervisor). */
export const FUNCOES_COM_ROTEIRO = ['REPOSITOR', 'PROMOTOR', 'SUPERVISOR'];
