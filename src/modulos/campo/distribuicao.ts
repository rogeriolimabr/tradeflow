// Distribuição automática de roteiros (réplica de distribuirRoteiros do Base44): regras puras, sem agendador.
export interface Ponto { lat: number; lng: number }
export interface LojaGeo { id: string; nome: string; latitude?: number | null; longitude?: number | null }
export interface PromotorGeo { id: string; ultimo_login_geo?: { lat?: number; lng?: number } | null }
export interface PassoRota { id: string; nome: string; distancia_m: number }
export interface RotaOtimizada { rota: PassoRota[]; distancia_total_m: number; tempo_estimado_min: number }

const LUANDA: Ponto = { lat: -8.839, lng: 13.289 };

/** Distância em metros (haversine). */
export function distanciaMetros(a: Ponto, b: Ponto): number {
  const R = 6371e3;
  const rad = (x: number): number => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const pontoDe = (l: LojaGeo): Ponto => ({ lat: l.latitude ?? 0, lng: l.longitude ?? 0 });

/**
 * Cada loja vai para o promotor mais próximo (posição do último login; omissão Luanda).
 * Loja sem coordenadas reparte-se em rodízio pela posição na lista, para não sobrecarregar um só.
 */
export function agruparPorProximidade(lojas: readonly LojaGeo[], promotores: readonly PromotorGeo[]): Record<string, LojaGeo[]> {
  const grupos: Record<string, LojaGeo[]> = {};
  if (promotores.length === 0 || lojas.length === 0) return grupos;
  for (const p of promotores) grupos[p.id] = [];
  lojas.forEach((loja, indice) => {
    const sem = !loja.latitude || !loja.longitude;
    let alvo = promotores[sem ? indice % promotores.length : 0] ?? promotores[0]!;
    if (!sem) {
      let menor = Infinity;
      for (const p of promotores) {
        const geo = { lat: p.ultimo_login_geo?.lat || LUANDA.lat, lng: p.ultimo_login_geo?.lng || LUANDA.lng };
        const d = distanciaMetros(geo, pontoDe(loja));
        if (d < menor) { menor = d; alvo = p; }
      }
    }
    (grupos[alvo.id] ??= []).push(loja);
  });
  return grupos;
}

/** Vizinho mais próximo + 2-opt (até 5 passagens); ~25 km/h em Luanda e 10 min por loja. */
export function otimizarRota(lojas: readonly LojaGeo[], inicioGeo?: { lat?: number; lng?: number } | null): RotaOtimizada {
  if (lojas.length === 0) return { rota: [], distancia_total_m: 0, tempo_estimado_min: 0 };
  const inicio: Ponto = { lat: inicioGeo?.lat || LUANDA.lat, lng: inicioGeo?.lng || LUANDA.lng };
  const restantes = [...lojas];
  const ordem: LojaGeo[] = [];
  let atual = inicio;
  while (restantes.length > 0) {
    let melhor = 0;
    let menor = Infinity;
    restantes.forEach((l, i) => {
      const d = distanciaMetros(atual, pontoDe(l));
      if (d < menor) { menor = d; melhor = i; }
    });
    const prox = restantes.splice(melhor, 1)[0]!;
    ordem.push(prox);
    atual = pontoDe(prox);
  }
  let melhorou = true;
  for (let passagem = 0; melhorou && passagem < 5 && ordem.length > 3; passagem++) {
    melhorou = false;
    for (let i = 0; i < ordem.length - 1; i++) {
      for (let j = i + 1; j < ordem.length; j++) {
        const pts: Ponto[] = [inicio, ...ordem.map(pontoDe), inicio];
        const q = (k: number): Ponto => pts[k] ?? inicio;
        const antes = distanciaMetros(q(i), q(i + 1)) + distanciaMetros(q(j), q(j + 1));
        const depois = distanciaMetros(q(i), q(j)) + distanciaMetros(q(i + 1), q(j + 1));
        if (depois < antes - 1) {
          ordem.splice(i + 1, j - i, ...ordem.slice(i + 1, j + 1).reverse());
          melhorou = true;
        }
      }
    }
  }
  let total = 0;
  let pos = inicio;
  const rota = ordem.map((l) => {
    const d = distanciaMetros(pos, pontoDe(l));
    total += d;
    pos = pontoDe(l);
    return { id: l.id, nome: l.nome, distancia_m: Math.round(d) };
  });
  return { rota, distancia_total_m: Math.round(total), tempo_estimado_min: Math.round((total / 1000 / 25) * 60) + rota.length * 10 };
}

export interface EquipaDistribuir { id: string; supervisor_id?: string | null; cliente_id?: string | null }
export interface PromotorDistribuir extends PromotorGeo { equipe_id?: string | null }
export interface LojaDistribuir extends LojaGeo { cliente_id?: string | null }
export interface RoteiroADistribuir { promotor_id: string; equipe_id: string; loja_ids: string[]; rota: RotaOtimizada }

/**
 * distribuirRoteiros: por equipa com supervisor e promotores, as lojas ativas do cliente da equipa (ou sem cliente)
 * vão para os promotores que ainda não têm roteiro hoje; quem fica sem lojas não recebe roteiro.
 */
export function distribuirRoteiros(
  equipas: readonly EquipaDistribuir[],
  promotores: readonly PromotorDistribuir[],
  lojas: readonly LojaDistribuir[],
  promotoresComRoteiroHoje: readonly string[],
): RoteiroADistribuir[] {
  const ja = new Set(promotoresComRoteiroHoje);
  const saida: RoteiroADistribuir[] = [];
  for (const eq of equipas) {
    if (!eq.supervisor_id) continue;
    const doGrupo = promotores.filter((p) => p.equipe_id === eq.id && !ja.has(p.id));
    if (doGrupo.length === 0) continue;
    const dela = eq.cliente_id ? lojas.filter((l) => !l.cliente_id || l.cliente_id === eq.cliente_id) : [...lojas];
    if (dela.length === 0) continue;
    const grupos = agruparPorProximidade(dela, doGrupo);
    for (const p of doGrupo) {
      const minhas = grupos[p.id] ?? [];
      if (minhas.length === 0) continue;
      saida.push({ promotor_id: p.id, equipe_id: eq.id, loja_ids: minhas.map((l) => l.id), rota: otimizarRota(minhas, p.ultimo_login_geo) });
    }
  }
  return saida;
}
