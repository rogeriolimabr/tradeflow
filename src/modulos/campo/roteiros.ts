// Regras puras do roteiro (réplica de Roteiro.jsx do Base44): estado de cada dia e cumprimento.
import { z } from 'zod';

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

const configFolgasSchema = z.record(z.string(), z.object({ dias_semana: z.array(z.coerce.number()) }).passthrough());

/**
 * Dias de folga coletiva da empresa (0 = domingo … 6 = sábado), como diasFolgaColetiva do Base44:
 * a configuração `folgas_coletivas` (JSON) da empresa vence; senão `dias_folga` da empresa; senão domingo.
 * Configuração ilegível é ignorada (nunca rebenta).
 */
export function diasFolgaColetiva(empresaId: string, configuracaoJson: string | null | undefined, diasFolgaEmpresa: readonly number[] | null | undefined): number[] {
  if (configuracaoJson) {
    try {
      const lida = configFolgasSchema.safeParse(JSON.parse(configuracaoJson));
      const entrada = lida.success ? lida.data[empresaId] : undefined;
      if (entrada) return entrada.dias_semana.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    } catch { /* configuração ilegível: cai para os dias da empresa */ }
  }
  const proprios = (diasFolgaEmpresa ?? []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  return proprios.length > 0 ? proprios : [0];
}

/** A folga coletiva só vale para quem tem roteiro (repositor, promotor, supervisor). */
export function ehFolgaDoColaborador(funcao: string, diaSemanaNumero: number, diasFolga: readonly number[]): boolean {
  return FUNCOES_COM_ROTEIRO.includes(funcao) && diasFolga.includes(diaSemanaNumero);
}

export interface LinhaRoteiro { loja_id: string; ordem: number }
/**
 * Duplicar um dia para outro (duplicarRota do Base44): o destino fica com as mesmas lojas, pela ordem
 * do dia de origem, renumeradas de 1; o que o destino tinha antes é substituído. Origem vazia não faz nada.
 */
export function duplicarDia(origem: readonly LinhaRoteiro[]): LinhaRoteiro[] {
  return [...origem].sort((a, b) => a.ordem - b.ordem).map((l, i) => ({ loja_id: l.loja_id, ordem: i + 1 }));
}
