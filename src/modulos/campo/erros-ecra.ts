/** Regras puras do ecrã dos erros do campo (o servidor limita e fixa os dados; isto só ordena e conta). */

export type ErroCampoEcra = { id: string; data_hora?: string | null; modulo?: string | null; mensagem?: string | null; rota?: string | null; email?: string | null; codigo_http?: number | null; tipo_erro?: string | null; resolvido?: boolean | null; origem?: string | null };

/** Por resolver primeiro, erros do sistema antes dos do utilizador, depois o mais recente. */
export function ordenarErrosCampo<T extends ErroCampoEcra>(erros: readonly T[]): T[] {
  const peso = (e: ErroCampoEcra) => (e.resolvido ? 2 : 0) + (e.tipo_erro === 'SISTEMA' ? 0 : 1);
  return [...erros].sort((a, b) => peso(a) - peso(b) || (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

/** Total, por resolver, do sistema por resolver e feitos offline. */
export function resumoDeErrosCampo(erros: readonly ErroCampoEcra[]): { total: number; porResolver: number; sistemaPorResolver: number; offline: number } {
  const abertos = erros.filter((e) => !e.resolvido);
  return { total: erros.length, porResolver: abertos.length, sistemaPorResolver: abertos.filter((e) => e.tipo_erro === 'SISTEMA').length, offline: erros.filter((e) => e.origem === 'OFFLINE').length };
}
