// Regras puras do playbook de execução (PlaybookExecucao do Base44): listas em JSON validadas e gravadas limpas.
import { listaDeTextos } from './guias-avisos.ts';

export type CategoriaPortfolio = { categoria: string; produtos: { nome: string; descricao: string; qualidade: string; argumento: string }[] };
export type PassoComposicao = { fase: string; passo: string; descritor: string };

const t = (v: unknown): string => (typeof v === 'string' ? v.trim() : ''); // tipo-unknown: valor de JSON do cliente
function lerLista(bruto: string | null | undefined): unknown[] | null { // tipo-unknown: itens de JSON do cliente
  if (bruto === null || bruto === undefined || String(bruto).trim() === '') return [];
  let v: unknown; // tipo-unknown: JSON vindo do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  return Array.isArray(v) ? v : null;
}

/** Portfólio: lista de {categoria, produtos:[{nome, descricao, qualidade, argumento}]}; categoria e nome do produto obrigatórios. */
export function listaDePortfolio(bruto: string | null | undefined): CategoriaPortfolio[] | null {
  const l = lerLista(bruto); if (!l) return null;
  const saida: CategoriaPortfolio[] = [];
  for (const c of l) {
    if (typeof c !== 'object' || c === null) return null;
    const o = c as Record<string, unknown>; // tipo-unknown: item de JSON do cliente
    const categoria = t(o.categoria); if (!categoria) return null;
    const lp = o.produtos === undefined ? [] : o.produtos;
    if (!Array.isArray(lp)) return null;
    const produtos: CategoriaPortfolio['produtos'] = [];
    for (const p of lp) {
      if (typeof p !== 'object' || p === null) return null;
      const q = p as Record<string, unknown>; // tipo-unknown: item de JSON do cliente
      const nome = t(q.nome); if (!nome) return null;
      produtos.push({ nome, descricao: t(q.descricao), qualidade: t(q.qualidade), argumento: t(q.argumento) });
    }
    saida.push({ categoria, produtos });
  }
  return saida;
}

/** Composição da execução: lista de {fase, passo, descritor}; o passo é obrigatório. */
export function listaDeComposicao(bruto: string | null | undefined): PassoComposicao[] | null {
  const l = lerLista(bruto); if (!l) return null;
  const saida: PassoComposicao[] = [];
  for (const c of l) {
    if (typeof c !== 'object' || c === null) return null;
    const o = c as Record<string, unknown>; // tipo-unknown: item de JSON do cliente
    const passo = t(o.passo); if (!passo) return null;
    saida.push({ fase: t(o.fase), passo, descritor: t(o.descritor) });
  }
  return saida;
}

export { listaDeTextos };
