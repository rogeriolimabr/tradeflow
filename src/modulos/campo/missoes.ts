import { z } from 'zod';

/**
 * Regras puras da missão diária (réplica de MissaoDiaria.jsx e criarMissaoEquipa do Base44).
 * Estados: PENDENTE → EM_EXECUCAO → EM_VALIDACAO → CONCLUIDA | CORRECAO_SOLICITADA → EM_VALIDACAO.
 */
export const ESTADOS_MISSAO = ['PENDENTE', 'EM_EXECUCAO', 'EVIDENCIA_ENVIADA', 'EM_VALIDACAO', 'CONCLUIDA', 'CORRECAO_SOLICITADA'] as const;
export const TIPOS_EVIDENCIA = ['FOTO', 'ANTES_DEPOIS', 'GPS', 'QUANTIDADE', 'CHECKLIST', 'COMENTARIO', 'DOCUMENTO', 'OUTRO'] as const;
export type EstadoMissao = (typeof ESTADOS_MISSAO)[number];

const tipoEvidencia = z.enum(TIPOS_EVIDENCIA);
const gps = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

/** Tipos de evidência guardados como lista JSON; devolve null se inválida. Vazia = só FOTO (como no Base44). */
export function lerTiposEvidencia(texto: unknown): string[] | null { // tipo-unknown: valor vindo do cliente, validado aqui
  let bruto: unknown; // tipo-unknown: texto guardado vindo do cliente
  try { bruto = typeof texto === 'string' ? JSON.parse(texto || '["FOTO"]') : texto ?? ['FOTO']; } catch { return null; }
  const r = z.array(tipoEvidencia).safeParse(bruto);
  if (!r.success) return null;
  const unicos = [...new Set(r.data)];
  return unicos.length ? unicos : ['FOTO'];
}

/** Sem exigir evidência, os tipos ficam em FOTO (criarMissaoEquipa). */
export function tiposFinais(exige: boolean, tipos: string[]): string[] { return exige ? tipos : ['FOTO']; }

/** GPS da evidência: {lat,lng} válido, ou null se vazio; undefined se inválido. */
export function lerGps(texto: unknown): { lat: number; lng: number } | null | undefined { // tipo-unknown: valor vindo do cliente, validado aqui
  if (texto === null || texto === undefined || texto === '') return null;
  let bruto: unknown; // tipo-unknown: texto guardado vindo do cliente
  try { bruto = typeof texto === 'string' ? JSON.parse(texto) : texto; } catch { return undefined; }
  if (bruto === null) return null;
  const r = gps.safeParse(bruto);
  return r.success ? r.data : undefined;
}

type Transicao = { de: EstadoMissao; para: EstadoMissao; equipa: boolean };
const TRANSICOES: Transicao[] = [
  { de: 'PENDENTE', para: 'EM_EXECUCAO', equipa: false },
  { de: 'EM_EXECUCAO', para: 'EM_VALIDACAO', equipa: false },
  { de: 'CORRECAO_SOLICITADA', para: 'EM_VALIDACAO', equipa: false },
  { de: 'EM_VALIDACAO', para: 'CONCLUIDA', equipa: true },
  { de: 'EM_VALIDACAO', para: 'CORRECAO_SOLICITADA', equipa: true },
];

/** Erro (texto) se a transição não é permitida a quem a pede; null se pode. Mesmo estado = sem mudança. */
export function erroTransicao(de: string, para: string, equipa: boolean): string | null {
  if (de === para) return null;
  const t = TRANSICOES.find((x) => x.de === de && x.para === para);
  if (!t) return 'Esta mudança de estado não é permitida.';
  if (t.equipa && !equipa) return 'Só a supervisão valida a missão.';
  return null;
}

/** Evidência em falta para enviar à validação (réplica de enviarEvidencia). Devolve o erro ou null. */
export function evidenciaEmFalta(tipos: string[], ev: { url?: unknown; gps?: unknown; quantidade?: unknown }): string | null { // tipo-unknown: valor vindo do cliente, validado aqui
  const preenchido = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== ''; // tipo-unknown: valor vindo do cliente, validado aqui
  if (tipos.includes('FOTO') && !tipos.includes('COMENTARIO') && !preenchido(ev.url)) return 'Foto obrigatória para esta missão.';
  if (tipos.includes('GPS') && !ev.gps) return 'GPS obrigatório para esta missão.';
  if (tipos.includes('QUANTIDADE') && !preenchido(ev.quantidade)) return 'Quantidade obrigatória para esta missão.';
  return null;
}

/** Visibilidade para quem não vê a equipa (réplica do filtro de MissaoDiaria.jsx para promotor/repositor). */
export function missaoVisivelAoPromotor(m: Record<string, unknown>, colaboradorId: string | null | undefined): boolean { // tipo-unknown: valor vindo do cliente, validado aqui
  return (!!colaboradorId && m.promotor_id === colaboradorId) || m.publico === 'TODOS' || m.publico === 'PROMOTOR';
}

/** Um promotor só mexe numa missão que não é de outro: sem atribuição ou atribuída a ele. */
export function missaoEditavelPeloPromotor(m: Record<string, unknown>, colaboradorId: string | null | undefined): boolean { // tipo-unknown: valor vindo do cliente, validado aqui
  const dono = m.promotor_id;
  return dono === null || dono === undefined || dono === '' || (!!colaboradorId && dono === colaboradorId);
}
