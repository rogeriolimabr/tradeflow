// Regras puras do PDV, reutilizáveis por outros módulos (ex.: Campo para validar check-in).
import { vazio, distanciaMetros, chaveBusca } from '../../nucleo/texto.ts';
import { COORDENADA_GENERICA } from './opcoes.js';

export const temGps = (r) => !vazio(r.latitude) && !vazio(r.longitude);

export const gpsGenerico = (r) => temGps(r)
  && Math.abs(r.latitude - COORDENADA_GENERICA.latitude) < 0.0005
  && Math.abs(r.longitude - COORDENADA_GENERICA.longitude) < 0.0005;

/** Está dentro do raio de check-in da loja? */
export function dentroDoRaio(loja, latitude, longitude) {
  if (!temGps(loja)) return false;
  return distanciaMetros(loja.latitude, loja.longitude, latitude, longitude) <= (loja.geofence_metros ?? 200);
}

/** Agrupa lojas (já da mesma empresa) a menos de `metros` umas das outras, com nomes diferentes. */
export function lojasMuitoProximas(lojas, metros = 25) {
  const comGps = lojas.filter((r) => temGps(r) && !gpsGenerico(r));
  const vistos = new Set();
  const grupos = [];
  for (let i = 0; i < comGps.length; i++) {
    if (vistos.has(comGps[i].id)) continue;
    const grupo = [comGps[i]];
    for (let j = i + 1; j < comGps.length; j++) {
      const a = comGps[i];
      const b = comGps[j];
      if (distanciaMetros(a.latitude, a.longitude, b.latitude, b.longitude) < metros) { grupo.push(b); vistos.add(b.id); }
    }
    if (grupo.length > 1 && new Set(grupo.map((r) => chaveBusca(r.nome))).size > 1) grupos.push(grupo);
  }
  return grupos;
}
