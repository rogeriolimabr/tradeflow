// Guias, avisos e erros do campo (AvisoCampo, ExposicaoGuiaCampo, SystemErrorLogCampo): regras puras.
import { dataDeLuanda } from './regras.js';

export const LIMITE_SEMANAL_GUIA = 2;
export const JANELA_DEDUP_GUIA_MS = 10 * 60 * 1000;

/** O período de exibição do aviso: se houver as duas datas, a última não pode ser anterior à primeira. */
export function erroPeriodoAviso(de: string | null | undefined, ate: string | null | undefined): string | null {
  if (de && ate && ate < de) return 'A data final não pode ser anterior à inicial.';
  return null;
}

/** Segunda-feira da semana de Luanda (segunda a domingo), AAAA-MM-DD: chave da contagem semanal. */
export function semanaDeLuanda(instante: Date = new Date()): string {
  const dia = dataDeLuanda(instante);
  const d = new Date(`${dia}T00:00:00Z`);
  const desdeSegunda = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - desdeSegunda * 86400000).toISOString().slice(0, 10);
}

export type DecisaoExposicao = 'REGISTAR' | 'LIMITE' | 'DUPLICADA';

/**
 * Exposição AUTOMÁTICA de um guia: depois de 2 na semana não aparece mais; se já houve uma nos últimos 10 minutos
 * (mesmo item em vários painéis) não conta outra. MANUAL e SUPORTE nunca contam para o limite.
 */
export function decidirExposicao(origem: string, autoNaSemana: number, ultimaAutoEm: string | null, agora: Date = new Date()): DecisaoExposicao {
  if (origem !== 'AUTO') return 'REGISTAR';
  if (autoNaSemana >= LIMITE_SEMANAL_GUIA) return 'LIMITE';
  if (ultimaAutoEm && agora.getTime() - new Date(ultimaAutoEm).getTime() < JANELA_DEDUP_GUIA_MS) return 'DUPLICADA';
  return 'REGISTAR';
}

/** Texto do registo de erro: aparado e cortado ao máximo (o registo de erros nunca deve falhar por tamanho). */
// tipo-unknown: o valor vem de um pedido por validar
export const cortar = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export const FUNCOES_GUIA = ['PROMOTORA', 'REPOSITOR', 'SUPERVISOR', 'COORDENADOR', 'GESTOR_CLIENTE'] as const;

/** Lê uma lista JSON de textos (passos, funções); vazio ⇒ []; inválido ⇒ null. */
export function listaDeTextos(bruto: string | null | undefined): string[] | null {
  if (bruto === null || bruto === undefined || String(bruto).trim() === '') return [];
  let v: unknown; // tipo-unknown: JSON vindo do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) return null;
  return v.map((x) => x.trim()).filter((x) => x !== '');
}

export type BloqueioGuia = { msg: string; tipo: string };

/** Lê os bloqueios do slide (lista JSON de {msg, tipo}); vazio ⇒ []; inválido ou sem mensagem ⇒ null. */
export function listaDeBloqueios(bruto: string | null | undefined): BloqueioGuia[] | null {
  if (bruto === null || bruto === undefined || String(bruto).trim() === '') return [];
  let v: unknown; // tipo-unknown: JSON vindo do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  if (!Array.isArray(v)) return null;
  const saida: BloqueioGuia[] = [];
  for (const x of v) {
    if (typeof x !== 'object' || x === null) return null;
    const o = x as { msg?: unknown; tipo?: unknown }; // tipo-unknown: elemento do JSON do cliente
    if (typeof o.msg !== 'string' || !o.msg.trim()) return null;
    saida.push({ msg: o.msg.trim(), tipo: typeof o.tipo === 'string' ? o.tipo.trim() : '' });
  }
  return saida;
}

/** O guia vale para a função? Lista de funções vazia = todas. */
export function slideVisivelPara(funcoes: readonly string[], funcao: string): boolean {
  return funcoes.length === 0 || funcoes.includes(funcao);
}
