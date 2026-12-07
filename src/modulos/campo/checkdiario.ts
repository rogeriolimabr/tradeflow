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
