/** Regras puras da presença por ação (réplica de RegistroPresencaAcao / presencaAcao do app Campo). */

export const MOTIVOS_SEM_FOTO = ['CAMARA_INDISPONIVEL', 'PERMISSAO_NEGADA', 'ERRO_UPLOAD', 'SEM_RESPOSTA', 'SEM_MEMORIA', 'CAMARA_OCUPADA', 'SEM_SUPORTE'] as const;
/** Luanda não tem horário de verão: UTC+1 fixo. */
const LUANDA_MS = 3_600_000;
export const MOTIVO_MIN = 5;

/** Data (AAAA-MM-DD) e hora (HH:MM) locais de Luanda. */
export function partesLocais(d: Date): { data: string; hora: string } {
  const iso = new Date(d.getTime() + LUANDA_MS).toISOString();
  return { data: iso.slice(0, 10), hora: iso.slice(11, 16) };
}

/** A foto da loja no check-in é obrigatória; só se dispensa com motivo técnico da lista (nunca por escolha). */
export function erroFotoCheckin(fotoUri: unknown, motivoSemFoto: unknown): string | null { // tipo-unknown: vem de registos genéricos, só se testa
  const foto = typeof fotoUri === 'string' ? fotoUri.trim() : '';
  const motivo = typeof motivoSemFoto === 'string' ? motivoSemFoto.trim() : '';
  if (foto) return null;
  return (MOTIVOS_SEM_FOTO as readonly string[]).includes(motivo) ? null : 'Tire a foto da loja para fazer o check-in (ou indique a falha técnica).';
}

/** Motivo escrito com o mínimo de letras (sair sem concluir, fecho forçado). */
export function erroMotivo(texto: unknown, min = MOTIVO_MIN): string | null { // tipo-unknown: vem de registos genéricos, só se testa
  const t = typeof texto === 'string' ? texto.trim() : '';
  return t.length >= min ? null : `Escreva o motivo (mínimo ${min} letras).`;
}

export type EstadoPresenca = 'CHECKIN' | 'CONCLUIDO' | 'SAIU_SEM_CONCLUIR' | 'INCOMPLETO';
