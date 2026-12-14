// Regras puras dos pontos (lojas) das ações (réplica de PontoAcao e AcaoPonto do Base44). Não lê nem grava nada.

/** Código do ponto: maiúsculas, sem espaços nas pontas; obrigatório. */
export function codigoDoPonto(codigo: string | null | undefined): string { return (codigo ?? '').trim().toUpperCase(); }

/** GPS: latitude e longitude vêm juntas e dentro dos limites; «confirmado» exige as duas. */
export function erroGpsPonto(o: { latitude: number | null | undefined; longitude: number | null | undefined; confirmado: boolean }): string | null {
  const tem = (n: number | null | undefined) => typeof n === 'number' && Number.isFinite(n);
  if (tem(o.latitude) !== tem(o.longitude)) return 'Indique a latitude e a longitude juntas.';
  if (tem(o.latitude) && (Math.abs(o.latitude as number) > 90 || Math.abs(o.longitude as number) > 180)) return 'Coordenadas fora dos limites.';
  if (o.confirmado && !tem(o.latitude)) return 'Para confirmar o GPS indique a latitude e a longitude.';
  return null;
}

/** Hora «HH:MM» válida. */
const hora = (h: string | null | undefined) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h ?? '');

/** Ligação ação↔ponto: horário completo e ordenado; datas ordenadas; ponto inativo não se liga. */
export function erroLigacaoPonto(o: { horarioInicio?: string | null; horarioFim?: string | null; dataInicio?: string | null; dataFim?: string | null; pontoAtivo: boolean }): { campo: string; erro: string } | null {
  if (!o.pontoAtivo) return { campo: 'ponto_id', erro: 'Este ponto está inativo.' };
  const hi = o.horarioInicio || null; const hf = o.horarioFim || null;
  if ((hi && !hora(hi)) || (hf && !hora(hf))) return { campo: 'horario_inicio', erro: 'Horário inválido (use HH:MM).' };
  if (hi && hf && hf <= hi) return { campo: 'horario_fim', erro: 'O fim do horário tem de ser depois do início.' };
  if (o.dataInicio && o.dataFim && o.dataFim < o.dataInicio) return { campo: 'data_fim', erro: 'A data de fim não pode ser anterior à de início.' };
  return null;
}

const SEGUINTES: Record<string, string[]> = { PLANEADO: ['ATIVO', 'CANCELADO'], ATIVO: ['CONCLUIDO', 'CANCELADO'], CONCLUIDO: [], CANCELADO: [] };
/** Estados da ligação só avançam: PLANEADO → ATIVO → CONCLUIDO, ou CANCELADO antes de concluir. */
export function transicaoPontoValida(de: string, para: string): boolean { return de === para || (SEGUINTES[de] ?? []).includes(para); }
