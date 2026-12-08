// Regras puras da evidência fotográfica (réplica de limparMidiasExpiradas e do CheckDiario.jsx do Base44).
// Regra permanente: nenhuma evidência é apagada; a foto expirada passa a ARQUIVADA com motivo e data.
const DIA_MS = 24 * 3600 * 1000;
/** Fotos de check expiram 35 dias depois de tiradas (CheckDiario.jsx). */
export const DIAS_VALIDADE_FOTO = 35;
export const MOTIVO_EXPIRADA = 'Expirada — preservada para auditoria';

export const expiraEm = (agora: Date): string => new Date(agora.getTime() + DIAS_VALIDADE_FOTO * DIA_MS).toISOString();

export interface FotoArquivavel { expira_em?: string | null; arquivado?: boolean | number | null }

/** Expirada e ainda não arquivada: candidata ao arquivo. */
export const fotoExpirada = (f: FotoArquivavel, agora: Date): boolean =>
  !!f.expira_em && Date.parse(f.expira_em) < agora.getTime() && !(f.arquivado === true || f.arquivado === 1);

/** Campos a gravar ao arquivar (por = id de quem corre, ou SISTEMA no agendamento). */
export const arquivarExpirada = (agora: Date, por?: string | null) => ({
  arquivado: true,
  arquivado_motivo: MOTIVO_EXPIRADA,
  arquivado_em: agora.toISOString(),
  arquivado_por: por || 'SISTEMA',
});
