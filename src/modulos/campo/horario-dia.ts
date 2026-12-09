// Regras puras da janela de horário por dia (réplica de base44/shared/horarioPorDia.ts). Não lê nem grava nada.

export type JanelaDia = {
  dia: number; ativo: boolean; trabalho_inicio: string; trabalho_fim: string;
  checkin_inicio: string; checkin_fim: string; checkout_inicio: string; checkout_fim: string;
};
// tipo-unknown: campos do registo da ação lidos da base
type CamposHorario = Record<string, unknown>;

export const DIA_SEM_ACAO_MENSAGEM = 'Hoje não há ação para este horário.';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// tipo-unknown: valor lido da base ou do pedido, validado aqui
const txt = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Minutos desde as 00:00; null se não for HH:MM válido. */
// tipo-unknown: valor lido da base ou do pedido, validado aqui
export function emMinutos(h: unknown): number | null {
  if (typeof h !== 'string' || !HHMM.test(h)) return null;
  return Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
}

/** Dia da semana ISO (1 = segunda … 7 = domingo) de "AAAA-MM-DD". null se a data for inválida. */
export function diaDaSemanaISO(data: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data.trim()) return null;
  return d.getUTCDay() === 0 ? 7 : d.getUTCDay();
}

/** `horarios_por_dia` guardado em JSON: lista de janelas ou null se vazia/inválida (cai no horário único da ação). */
// tipo-unknown: valor lido da base ou do pedido, validado aqui
export function lerHorariosPorDia(bruto: unknown): Array<Record<string, unknown>> | null {
  let v = bruto;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return null; } }
  if (!Array.isArray(v) || v.length === 0) return null;
  // tipo-unknown: valor lido da base ou do pedido, validado aqui
  return v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null);
}

/** Janela do dia: da tabela por dia se existir (dia sem linha = sem ação), senão o horário único da ação. */
export function janelaDoDia(acao: CamposHorario, data: string): JanelaDia {
  const dia = diaDaSemanaISO(data) ?? 0;
  const tabela = lerHorariosPorDia(acao.horarios_por_dia);
  if (!tabela) {
    return { dia, ativo: true, trabalho_inicio: txt(acao.horario_inicio), trabalho_fim: txt(acao.horario_fim),
      checkin_inicio: txt(acao.checkin_inicio), checkin_fim: txt(acao.checkin_fim), checkout_inicio: txt(acao.checkout_inicio), checkout_fim: txt(acao.checkout_fim) };
  }
  const l = tabela.find((t) => Number(t.dia) === dia);
  if (!l) return { dia, ativo: false, trabalho_inicio: '', trabalho_fim: '', checkin_inicio: '', checkin_fim: '', checkout_inicio: '', checkout_fim: '' };
  return { dia, ativo: l.ativo !== false && l.ativo !== 0, trabalho_inicio: txt(l.trabalho_inicio), trabalho_fim: txt(l.trabalho_fim),
    checkin_inicio: txt(l.checkin_inicio), checkin_fim: txt(l.checkin_fim), checkout_inicio: txt(l.checkout_inicio), checkout_fim: txt(l.checkout_fim) };
}

/** Hora dentro da janela (com tolerância em minutos). Sem janela válida configurada, nunca há "fora". */
export function dentroJanela(hora: string, inicio: string, fim: string, tolerancia = 0): boolean {
  const h = emMinutos(hora); const a = emMinutos(inicio); const b = emMinutos(fim);
  if (h === null || a === null || b === null) return true;
  return h >= a - tolerancia && h <= b + tolerancia;
}

/** Erro de configuração do horário da ação (HH:MM, fim depois do início, janelas coerentes); null se estiver certo. */
export function erroHorarioAcao(a: CamposHorario): string | null {
  const ks = ['horario_inicio', 'horario_fim', 'checkin_inicio', 'checkin_fim', 'checkout_inicio', 'checkout_fim'] as const;
  for (const k of ks) { const v = txt(a[k]); if (v && !HHMM.test(v)) return `Horário inválido em ${k}. Use HH:MM.`; }
  const par = (i: string, f: string): { x: number; y: number } | null => { const x = emMinutos(i); const y = emMinutos(f); return x !== null && y !== null ? { x, y } : null; };
  const t = par(txt(a.horario_inicio), txt(a.horario_fim)); if (t && t.x >= t.y) return 'O fim da ação deve ser posterior ao início.';
  const ci = par(txt(a.checkin_inicio), txt(a.checkin_fim)); if (ci && ci.x > ci.y) return 'Janela de check-in inválida.';
  const co = par(txt(a.checkout_inicio), txt(a.checkout_fim)); if (co && co.x > co.y) return 'Janela de check-out inválida.';
  return null;
}

/** Check-in: fora do dia da ação ou da janela exige autorização aprovada (ou a ação permitir fora do horário). */
export function avaliarCheckin(o: { janela: JanelaDia; hora: string; tolerancia?: number; permitirForaHorario: boolean; autorizado: boolean }): { ok: true } | { ok: false; erro: string } {
  if (!o.janela.ativo) return { ok: false, erro: DIA_SEM_ACAO_MENSAGEM };
  if (dentroJanela(o.hora, o.janela.checkin_inicio, o.janela.checkin_fim, o.tolerancia ?? 0) || o.permitirForaHorario || o.autorizado) return { ok: true };
  return { ok: false, erro: `Check-in fora da janela de hoje (${o.janela.checkin_inicio || '—'}–${o.janela.checkin_fim || '—'}). Peça autorização à supervisão e repita depois de aprovada.` };
}
