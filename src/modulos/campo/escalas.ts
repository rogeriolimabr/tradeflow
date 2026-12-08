/** Regras puras da escala das ações (réplica de EscalaAcao e gerarEscalaAcao do app Campo). */

export const CODIGOS_DIA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'] as const;
/** Salvaguarda do Base44: no máximo ~400 dias por geração. */
export const MAX_DIAS_ESCALA = 400;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Datas AAAA-MM-DD do período, inclusive; vazio se inválido ou fim antes do início. */
export function datasDoPeriodo(inicio: string, fim: string): string[] {
  if (!DATA.test(inicio) || !DATA.test(fim)) return []; // nosemgrep: regex_dos — regex fixa de tamanho constante (AAAA-MM-DD)
  const a = new Date(`${inicio}T00:00:00Z`); const b = new Date(`${fim}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || a > b) return [];
  const res: string[] = [];
  for (const d = new Date(a); d <= b && res.length < MAX_DIAS_ESCALA; d.setUTCDate(d.getUTCDate() + 1)) res.push(d.toISOString().slice(0, 10));
  return res;
}

export function codigoDoDia(data: string): string {
  if (!DATA.test(data)) return '';
  const d = new Date(`${data}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? '' : (CODIGOS_DIA[d.getUTCDay()] ?? '');
}

// tipo-unknown: os campos vêm de registos genéricos e só se comparam ou se copiam
export interface AlocacaoEscala { [campo: string]: unknown; acao_id?: unknown; pessoa_id?: unknown; pessoa_nome?: unknown; pessoa_tipo?: unknown; status?: unknown; ponto_principal?: unknown; turno?: unknown; horario_inicio?: unknown; horario_fim?: unknown }
export interface EntradaEscala { acao_id: string; pessoa_id: string; pessoa_nome: string; pessoa_tipo: string; data: string; ponto: string; turno: string; horario_inicio: string; horario_fim: string }
export interface AcaoEscala { id: string; data_inicio?: unknown; data_fim?: unknown; horario_inicio?: unknown; horario_fim?: unknown } // tipo-unknown: campos de registos genéricos, só se comparam ou copiam

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : ''); // tipo-unknown: campos de registos genéricos, só se comparam ou copiam

/**
 * Entradas novas da escala: promotoras ATIVAS com ponto principal × dias de trabalho do período (sem folgas da empresa),
 * sem repetir pessoa + data já existentes (idempotente). Horário: o da ação, senão o da alocação, senão 08:00–16:00; turno omissão 'integral'.
 * Devolve { erro } com a mensagem do Base44 quando não dá para gerar.
 */
export function gerarEscala(acao: AcaoEscala, alocacoes: readonly AlocacaoEscala[], existentes: readonly { [campo: string]: unknown; pessoa_id?: unknown; data?: unknown }[], folgas: readonly string[]): // tipo-unknown: campos de registos genéricos, só se comparam ou copiam
  { erro: string } | { novas: EntradaEscala[]; diasPeriodo: number; diasFolga: number; diasTrabalho: number } {
  const ini = txt(acao.data_inicio); const fim = txt(acao.data_fim);
  if (!ini || !fim) return { erro: 'A ação precisa de data de início e fim para gerar a escala.' };
  const elegiveis = alocacoes.filter((a) => a.acao_id === acao.id && a.status === 'ATIVA' && a.pessoa_tipo === 'PROMOTORA' && txt(a.ponto_principal));
  if (!elegiveis.length) return { erro: 'Nenhuma promotora ativa com ponto principal definido. Defina o ponto principal na alocação antes de gerar a escala.' };
  const datas = datasDoPeriodo(ini, fim);
  const trabalho = datas.filter((d) => !folgas.includes(codigoDoDia(d)));
  const ja = new Set(existentes.map((e) => `${String(e.pessoa_id)}|${String(e.data)}`));
  const novas: EntradaEscala[] = [];
  for (const a of elegiveis) {
    for (const d of trabalho) {
      if (ja.has(`${String(a.pessoa_id)}|${d}`)) continue;
      novas.push({ acao_id: acao.id, pessoa_id: String(a.pessoa_id), pessoa_nome: txt(a.pessoa_nome), pessoa_tipo: 'PROMOTORA', data: d, ponto: txt(a.ponto_principal),
        turno: txt(a.turno) || 'integral', horario_inicio: txt(acao.horario_inicio) || txt(a.horario_inicio) || '08:00', horario_fim: txt(acao.horario_fim) || txt(a.horario_fim) || '16:00' });
    }
  }
  return { novas, diasPeriodo: datas.length, diasFolga: datas.length - trabalho.length, diasTrabalho: trabalho.length };
}
