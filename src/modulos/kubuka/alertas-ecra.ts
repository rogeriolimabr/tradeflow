/** Regras puras do ecrã dos alertas de stock (só lê e agrupa; o estado muda pelas ações do recurso `kubuka_alertas`). */
export type AlertaEcra = { id: string; titulo?: string | null; tipo?: string | null; gravidade?: string | null; status?: string | null; criado_em?: string | null; arquivado?: boolean };

const ABERTO = (a: AlertaEcra) => !a.arquivado && (a.status === 'NOVO' || a.status === 'LIDO');
const PESO: Record<string, number> = { ALTA: 0, MEDIA: 1, BAIXA: 2 };
const peso = (a: AlertaEcra) => PESO[String(a.gravidade)] ?? 3;

export type ResumoAlertas = { abertos: number; novos: number; altos: number; rupturas: number; quarentenas: number };

/** Contagens do topo, só dos alertas abertos (NOVO ou LIDO); arquivados não contam. */
export function resumirAlertas(alertas: readonly AlertaEcra[]): ResumoAlertas {
  const a = alertas.filter(ABERTO);
  return { abertos: a.length, novos: a.filter((x) => x.status === 'NOVO').length, altos: a.filter((x) => x.gravidade === 'ALTA').length, rupturas: a.filter((x) => x.tipo === 'RUPTURA_STOCK').length, quarentenas: a.filter((x) => x.tipo === 'QUARENTENA_PENDENTE').length };
}

/** Alertas abertos: gravidade mais alta primeiro, depois os mais recentes. */
export function alertasAbertos(alertas: readonly AlertaEcra[]): AlertaEcra[] {
  return alertas.filter(ABERTO).sort((x, y) => peso(x) - peso(y) || String(y.criado_em ?? '').localeCompare(String(x.criado_em ?? '')));
}

/** Últimos alertas já tratados ou resolvidos (os mais recentes primeiro, no máximo `limite`). */
export function alertasFechados(alertas: readonly AlertaEcra[], limite = 10): AlertaEcra[] {
  return alertas.filter((a) => !a.arquivado && (a.status === 'TRATADO' || a.status === 'RESOLVIDO')).sort((x, y) => String(y.criado_em ?? '').localeCompare(String(x.criado_em ?? ''))).slice(0, limite);
}
