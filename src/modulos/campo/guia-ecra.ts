/** Regras puras do ecrã do Guia do campo (o servidor guarda semanas e slides; isto escolhe o que se mostra a quem lê). */
import { listaDeBloqueios, listaDeTextos, slideVisivelPara, type BloqueioGuia } from './guias-avisos.ts';

export type SlideBruto = { id: string; semana: number; ordem?: number | null; funcoes?: string | null; titulo: string; passos?: string | null; bloqueios?: string | null; exemplo?: string | null; ativo?: boolean | null };
export type SlideEcra = { id: string; titulo: string; passos: string[]; bloqueios: BloqueioGuia[]; exemplo: string };

/** Semanas (1–4) que têm pelo menos um slide ativo visível para a função, por ordem. */
export function semanasComGuia(slides: readonly SlideBruto[], funcao: string): number[] {
  const s = new Set<number>();
  for (const x of slides) if (x.ativo !== false && (funcao === '' || slideVisivelPara(listaDeTextos(x.funcoes) ?? [], funcao))) s.add(Number(x.semana));
  return [...s].filter((n) => n >= 1 && n <= 4).sort((a, b) => a - b);
}

/** Slides de uma semana para a função (função vazia = todos): ativos, por ordem; JSON inválido conta como lista vazia. */
export function slidesDaSemana(slides: readonly SlideBruto[], semana: number, funcao: string): SlideEcra[] {
  return slides
    .filter((x) => Number(x.semana) === semana && x.ativo !== false && (funcao === '' || slideVisivelPara(listaDeTextos(x.funcoes) ?? [], funcao)))
    .sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0) || a.titulo.localeCompare(b.titulo))
    .map((x) => ({ id: x.id, titulo: x.titulo, passos: listaDeTextos(x.passos) ?? [], bloqueios: listaDeBloqueios(x.bloqueios) ?? [], exemplo: String(x.exemplo ?? '') }));
}
