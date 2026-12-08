import { distanciaMetros } from '../../nucleo/texto.ts';

/** Raio fixo do check-in da Visibilidade PDV (visCheckInOut do Base44: RAIO_METROS = 250). */
export const RAIO_VIS_M = 250;

export type LojaGps = { latitude?: unknown; longitude?: unknown; coordenada_por_confirmar?: unknown }; // tipo-unknown: valores vindos do telemóvel, validados aqui
export type AvaliacaoVis = {
  distancia_loja_m: number | null;
  loja_sem_referencia: boolean;
  motivo_sem_referencia: string | null;
  fora_do_raio: boolean;
  status: 'CHECKIN_FEITO' | 'SEM_REFERENCIA_GPS' | 'FORA_DO_RAIO';
};

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v); // tipo-unknown: valores vindos do telemóvel, validados aqui

/**
 * GPS do check-in/out contra a loja (réplica de visCheckInOut): loja por confirmar ou sem coordenada = sem referência;
 * a distância só se calcula com as duas posições; > 250 m = fora do raio. Nunca bloqueia: só marca o estado.
 */
export function avaliarGpsVis(loja: LojaGps | null, lat: unknown, lng: unknown): AvaliacaoVis { // tipo-unknown: valores vindos do telemóvel, validados aqui
  let semRef = false;
  let motivo: string | null = null;
  let distancia: number | null = null;
  if (loja?.coordenada_por_confirmar === true) { semRef = true; motivo = 'Coordenada da loja por confirmar'; }
  else if (!loja || !num(loja.latitude) || !num(loja.longitude)) { semRef = true; motivo = 'Loja sem coordenada GPS'; }
  else if (num(lat) && num(lng)) distancia = Math.round(distanciaMetros(lat, lng, loja.latitude, loja.longitude));
  const fora = distancia !== null && distancia > RAIO_VIS_M;
  return {
    distancia_loja_m: distancia, loja_sem_referencia: semRef, motivo_sem_referencia: motivo, fora_do_raio: fora,
    status: semRef ? 'SEM_REFERENCIA_GPS' : fora ? 'FORA_DO_RAIO' : 'CHECKIN_FEITO',
  };
}

/** Diferença telemóvel↔servidor em minutos (só diagnóstico; > 5 = horário suspeito). null se a hora do aparelho for inválida. */
export function diferencaRelogioMin(dispositivoEm: unknown, agora: Date): number | null { // tipo-unknown: valores vindos do telemóvel, validados aqui
  if (typeof dispositivoEm !== 'string') return null;
  const t = new Date(dispositivoEm).getTime();
  return Number.isNaN(t) ? null : Math.round((t - agora.getTime()) / 60000);
}
