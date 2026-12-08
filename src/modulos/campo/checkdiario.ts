// Regras puras da ficha do Check Diário (réplica de CheckDiario do Base44), partilhadas com a interface e os testes.
import { vazio } from '../../nucleo/texto.ts';

export type TipoPreenchimento = 'TENHO_CELULAR' | 'SEM_CELULAR_FOTO_SUPERVISOR' | 'SEM_CELULAR_FICHA_PAPEL' | 'SEM_INTERNET';
export type StatusGeral = 'CONCLUIDO' | 'PENDENTE' | 'TRANSCRITO' | 'LOJA_FECHADA';

/** Acima desta diferença (minutos) entre telemóvel e servidor o horário é suspeito (Base44: >5 min). */
export const LIMITE_RELOGIO_MIN = 5;

/** Minutos (inteiros, com sinal) entre a hora do telemóvel e a do servidor; null se faltar ou for inválida. */
export function diferencaRelogioMin(dispositivoIso: string | null | undefined, servidorIso: string): number | null {
  if (vazio(dispositivoIso)) return null;
  const d = Date.parse(String(dispositivoIso));
  const s = Date.parse(servidorIso);
  if (!Number.isFinite(d) || !Number.isFinite(s)) return null;
  return Math.round((d - s) / 60000);
}

export const relogioSuspeito = (diffMin: number | null | undefined): boolean =>
  typeof diffMin === 'number' && Math.abs(diffMin) > LIMITE_RELOGIO_MIN;

/** Estado geral derivado: loja fechada > preenchida por outra via (transcrita) > visita por fechar > concluído. */
// tipo-unknown: o registo vem de fora; só se lêem estes campos
export function statusGeral(r: { loja_fechada?: unknown; tipo_preenchimento?: unknown }, visitaConcluida: boolean): StatusGeral {
  if (r.loja_fechada === true) return 'LOJA_FECHADA';
  if (!vazio(r.tipo_preenchimento) && r.tipo_preenchimento !== 'TENHO_CELULAR') return 'TRANSCRITO';
  return visitaConcluida ? 'CONCLUIDO' : 'PENDENTE';
}

/** Porque a visita não ganha o selo Loja Perfeita (null = nada em falta nas fotos). Score e rupturas ficam para os itens (CheckItem). */
// tipo-unknown: o registo vem de fora; só se lêem estes campos
export function motivoNaoSelo(r: { loja_fechada?: unknown; foto_antes?: unknown; foto_depois?: unknown }): string | null {
  if (r.loja_fechada === true) return 'Loja fechada: sem selo Loja Perfeita.';
  const falta: string[] = [];
  if (vazio(r.foto_antes)) falta.push('foto do antes');
  if (vazio(r.foto_depois)) falta.push('foto do depois');
  return falta.length ? `Falta ${falta.join(' e ')} da gôndola.` : null;
}

// tipo-unknown: o corpo vem de fora; só se lêem os campos abaixo
export function validarCheckDiario(r: Readonly<Record<string, unknown>>): Record<string, string> {
  const erros: Record<string, string> = {};
  if (r.loja_fechada === true && vazio(r.motivo_fechada)) erros.motivo_fechada = 'Diga porque a loja estava fechada.';
  if (r.tipo_preenchimento === 'SEM_CELULAR_FOTO_SUPERVISOR') {
    if (vazio(r.supervisor_foto_nome)) erros.supervisor_foto_nome = 'Indique o supervisor que tirou a foto.';
    if (vazio(r.foto_prova)) erros.foto_prova = 'A foto-prova é obrigatória.';
  }
  if (r.tipo_preenchimento === 'SEM_CELULAR_FICHA_PAPEL' && vazio(r.codigo_ficha)) erros.codigo_ficha = 'Indique o código da ficha de papel.';
  if (r.checkout_gerente_alt === 'ASSINATURA' && vazio(r.assinatura_gerente)) erros.assinatura_gerente = 'Falta a assinatura do gerente.';
  if (r.checkout_gerente_alt === 'FOTO_REPOSITOR' && vazio(r.foto_prova)) erros.foto_prova = 'Falta a foto do repositor em frente à loja.';
  if (r.checkout_gerente_alt === 'JUSTIFICATIVA' && vazio(r.descricao)) erros.descricao = 'Escreva a justificativa.';
  return erros;
}

/** Estados de item que contam como ruptura/risco no score da ficha (Base44: calcularScore em CheckDiario.jsx). */
const ESTADOS_RISCO = new Set(['RUPTURA_TOTAL', 'RUPTURA_PARCIAL', 'VENCIDO', 'PROXIMO_VENCIMENTO']);

// tipo-unknown: ficha vinda de fora; só se lêem estes campos
export interface EntradaScoreFicha {
  loja_fechada?: unknown; foto_fachada?: unknown; foto_depois?: unknown; foto_ponto_extra?: unknown; hora_saida?: unknown; // tipo-unknown: valor vindo de fora; só se lê o necessário
}

/**
 * Score da ficha (0–100), igual ao do Base44: GPS 15 + fachada 15 + stock preenchido (≥50 % dos itens avaliáveis) 20
 * + (20 − 5 por item em risco, mínimo 0) + foto do depois 10 + ponto extra 10 + hora de saída 10. Loja fechada = 50.
 */
// tipo-unknown: itens vindos de fora; só se lêem estes campos
export function scoreDaFicha(
  f: EntradaScoreFicha,
  gpsOk: boolean,
  itens: ReadonlyArray<Readonly<Record<string, unknown>>>, // tipo-unknown: itens vindos de fora // tipo-unknown: valor vindo de fora; só se lê o necessário
): { score: number; rupturas: number } {
  const rupturas = itens.filter((i) => ESTADOS_RISCO.has(String(i.status))).length;
  if (f.loja_fechada === true) return { score: 50, rupturas };
  const avaliaveis = itens.filter((i) => i.status !== 'OFF');
  const preenchidos = avaliaveis.filter((i) => i.status === 'ABASTECIDO' || !vazio(i.estoque_qtd) || !vazio(i.frente)).length;
  const stockOk = avaliaveis.length === 0 || preenchidos >= avaliaveis.length * 0.5;
  let score = 0;
  if (gpsOk) score += 15;
  if (!vazio(f.foto_fachada)) score += 15;
  if (stockOk) score += 20;
  score += Math.max(0, 20 - rupturas * 5);
  if (!vazio(f.foto_depois) && f.foto_depois !== 'PENDENTE_SUPERVISOR') score += 10;
  if (!vazio(f.foto_ponto_extra)) score += 10;
  if (!vazio(f.hora_saida)) score += 10;
  return { score: Math.min(100, score), rupturas };
}

/** Duração em minutos entre HH:MM de chegada e saída; visita que cruza a meia-noite soma 24 h; inválido = 0. */
// tipo-unknown: horas digitadas; só se lêem como texto HH:MM
export function duracaoMinutos(chegada: unknown, saida: unknown): number { // tipo-unknown: valor vindo de fora; só se lê o necessário
  const ler = (h: unknown): number | null => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h ?? '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }; // tipo-unknown: valor vindo de fora; só se lê o necessário
  const c = ler(chegada); const s = ler(saida);
  if (c === null || s === null) return 0;
  return s < c ? s + 1440 - c : s - c;
}
