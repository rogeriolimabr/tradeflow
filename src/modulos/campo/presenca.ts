// Regras puras da presença diária (réplica da entidade AtaPresenca e do Ponto.jsx do Base44). Não lê nem grava nada.

export const MOTIVOS_SEM_GPS = ['GPS_SEM_SINAL', 'PERMISSAO_NEGADA', 'APARELHO_SEM_GPS', 'SEM_JUSTIFICACAO'] as const;
/** Entrada antecipada: janela de 15 min antes do início oficial (regra do dono, 19/11/2026). */
export const JANELA_ANTECIPADA_MIN = 15;
/** Fim do turno: às 16:00 nada se fecha sozinho; saída depois disto só fica marcada (regra do dono, 15/11/2026). */
export const FIM_TURNO = '16:00';

export interface EntradaPresenca {
  gps_status?: string | null; geo_lat?: number | null; geo_lng?: number | null;
  gps_motivo?: string | null; gps_justificacao?: string | null;
  origem_registo?: string | null;
}

/** Estado da entrada: o botão confirma; o fluxo automático fica a confirmar e não conta como presença. */
export function estadoEntrada(origem: string | null | undefined): 'CONFIRMADO' | 'ENTRADA_A_CONFIRMAR' {
  return origem === 'AUTOMATICO' ? 'ENTRADA_A_CONFIRMAR' : 'CONFIRMADO';
}

export function contaComoPresenca(r: { estado_entrada?: string | null; status?: string | null }): boolean {
  return (r.estado_entrada ?? 'CONFIRMADO') === 'CONFIRMADO' && (r.status ?? 'PRESENTE') === 'PRESENTE';
}

/** GPS da entrada: COM_GPS exige coordenadas; SEM_GPS exige motivo da lista e justificação (≤ 300). */
export function erroGps(r: EntradaPresenca): { campo: string; texto: string } | null {
  const estado = r.gps_status ?? 'GPS_PENDENTE';
  if (estado === 'COM_GPS' && (typeof r.geo_lat !== 'number' || typeof r.geo_lng !== 'number')) {
    return { campo: 'geo_lat', texto: 'Com GPS exige latitude e longitude.' };
  }
  if (estado === 'SEM_GPS') {
    if (!r.gps_motivo || !(MOTIVOS_SEM_GPS as readonly string[]).includes(r.gps_motivo)) return { campo: 'gps_motivo', texto: 'Diga porque não houve GPS.' };
    if (r.gps_motivo !== 'SEM_JUSTIFICACAO' && !(r.gps_justificacao ?? '').trim()) return { campo: 'gps_justificacao', texto: 'Justifique o ponto sem GPS.' };
  }
  if ((r.gps_justificacao ?? '').length > 300) return { campo: 'gps_justificacao', texto: 'A justificação tem no máximo 300 caracteres.' };
  return null;
}

/** Só a supervisão confirma um ponto sem GPS; só faz sentido quando o GPS é SEM_GPS. */
export function erroConfirmarGps(veEquipa: boolean, gpsStatus: string | null | undefined): string | null {
  if (!veEquipa) return 'Só a supervisão confirma o ponto sem GPS.';
  if (gpsStatus !== 'SEM_GPS') return 'Só se confirma um ponto sem GPS.';
  return null;
}

const minutosDoDia = (hhmm: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Entrada antecipada: dentro dos 15 min antes do início do turno; não é atraso nem hora extra. */
export function entradaAntecipada(horaEntrada: string, inicioTurno: string): { entrada_antecipada: boolean; entrada_antecipada_min: number } {
  const e = minutosDoDia(horaEntrada); const i = minutosDoDia(inicioTurno);
  if (e === null || i === null || e >= i || i - e > JANELA_ANTECIPADA_MIN) return { entrada_antecipada: false, entrada_antecipada_min: 0 };
  return { entrada_antecipada: true, entrada_antecipada_min: i - e };
}

export interface SaidaPresenca {
  utilizadorId: string; donoId: string; veEquipa: boolean;
  confirmacaoExplicita: boolean; justificacao?: string | null; horaSaida: string; hoje: boolean;
}
export interface ResultadoSaida {
  erro?: { campo: string; texto: string };
  motivo_fecho?: 'SAIDA_COLABORADOR' | 'SAIDA_APOS_TURNO' | 'FECHO_PELA_SUPERVISAO';
  origem_fecho?: 'PONTO' | 'PAINEL_PONTOS_SUPERVISOR'; fora_turno?: boolean; confirmacao_saida_explicita?: boolean;
}

/**
 * Saída: nunca automática (exige confirmação explícita). A própria pessoa fecha o seu dia; a supervisão fecha
 * por outra pessoa só com justificação. Saída depois do fim do turno não bloqueia: fica fora_turno + SAIDA_APOS_TURNO.
 */
export function decidirSaida(s: SaidaPresenca): ResultadoSaida {
  if (!s.confirmacaoExplicita) return { erro: { campo: 'confirmacao_saida_explicita', texto: 'A saída exige confirmação explícita.' } };
  const minutos = minutosDoDia(s.horaSaida);
  if (minutos === null) return { erro: { campo: 'hora_saida', texto: 'Hora de saída inválida.' } };
  const porOutro = s.utilizadorId !== s.donoId;
  if (porOutro) {
    if (!s.veEquipa) return { erro: { campo: 'hora_saida', texto: 'Só a supervisão fecha o ponto de outra pessoa.' } };
    if (!(s.justificacao ?? '').trim()) return { erro: { campo: 'motivo_fecho', texto: 'Justifique o fecho por outra pessoa.' } };
    return { motivo_fecho: 'FECHO_PELA_SUPERVISAO', origem_fecho: 'PAINEL_PONTOS_SUPERVISOR', fora_turno: minutos > (minutosDoDia(FIM_TURNO) ?? 960), confirmacao_saida_explicita: true };
  }
  const fora = minutos > (minutosDoDia(FIM_TURNO) ?? 960);
  return { motivo_fecho: fora ? 'SAIDA_APOS_TURNO' : 'SAIDA_COLABORADOR', origem_fecho: 'PONTO', fora_turno: fora, confirmacao_saida_explicita: true };
}

/** Diferença (minutos) entre a hora do aparelho e a do servidor, para auditoria de relógio manipulado. */
export function diferencaDispositivoMin(dispositivoIso: string, servidorIso: string): number | null {
  const d = Date.parse(dispositivoIso); const s = Date.parse(servidorIso);
  return Number.isNaN(d) || Number.isNaN(s) ? null : Math.round((d - s) / 60000);
}
