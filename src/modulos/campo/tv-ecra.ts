/** Regras puras do ecrã da TV TradeFlow (o servidor guarda e valida; isto só decide o que se mostra e em que ordem). */
import { mesmoNomeCanal } from './tv.ts';
import { ordenarConteudosTv } from './tv-feed.ts';
import { quadroRanking, type EventoRanking } from './ranking-ecra.ts';
import { diaDoEvento } from './selos.ts';

export type ConteudoTvEcra = {
  id: string; titulo: string; categoria: string; canal?: string | null; descricao?: string | null;
  url_video?: string | null; url_poster?: string | null; url_documento?: string | null; link_externo?: string | null;
  ordem?: number | null; ativo?: boolean | null; destaque?: boolean | null; pendente_aprovacao?: boolean | null;
};
export type AnuncioTvEcra = {
  id: string; titulo: string; mensagem: string; tipo: string; ativo?: boolean | null; destaque?: boolean | null;
  ordem?: number | null; exibe_de?: string | null; exibe_ate?: string | null;
};
export type CurtidaTvEcra = { conteudo_id: string; user_id?: string | null };

export const SEM_CANAL = 'Institucional';

const porDestaqueEOrdem = <T extends { destaque?: boolean | null; ordem?: number | null }>(a: T, b: T) =>
  Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)) || Number(a.ordem ?? 0) - Number(b.ordem ?? 0);

/** Anúncios a mostrar: ativos e dentro do período (datas AAAA-MM-DD inclusivas); destaque primeiro, depois a ordem. */
export function anunciosParaMostrar(anuncios: readonly AnuncioTvEcra[], hoje: string): AnuncioTvEcra[] {
  return anuncios
    .filter((a) => a.ativo !== false && !(a.exibe_de && hoje < a.exibe_de) && !(a.exibe_ate && hoje > a.exibe_ate))
    .sort(porDestaqueEOrdem);
}

/** Conteúdos que passam na TV: ativos e já aprovados (pendente nunca aparece), na sequência do feed (institucional, abertura, destaques, categorias, ordem). */
export function conteudosVisiveis(conteudos: readonly ConteudoTvEcra[]): ConteudoTvEcra[] {
  return ordenarConteudosTv(conteudos.filter((c) => c.ativo !== false && !c.pendente_aprovacao));
}

/** Agrupa por canal (nomes iguais sem distinguir maiúsculas nem acentos); sem canal (só Institucional) fica em «Institucional». */
export function agruparPorCanal(conteudos: readonly ConteudoTvEcra[]): { canal: string; itens: ConteudoTvEcra[] }[] {
  const grupos: { canal: string; itens: ConteudoTvEcra[] }[] = [];
  for (const c of conteudosVisiveis(conteudos)) {
    const nome = String(c.canal ?? '').trim() || SEM_CANAL;
    const g = grupos.find((x) => mesmoNomeCanal(x.canal, nome));
    if (g) g.itens.push(c); else grupos.push({ canal: nome, itens: [c] });
  }
  return grupos;
}

/**
 * Curtidas de um conteúdo e se a pessoa já curtiu (uma por pessoa; o servidor devolve 409 se repetir).
 * O servidor só lista à promotora as curtidas dela, por isso o total só é real para quem vê a equipa (`veTodas`);
 * para os outros é `null` (não se mostra um número errado). Issue #353.
 */
export function resumoCurtidas(curtidas: readonly CurtidaTvEcra[], conteudoId: string, userId: string | null | undefined, veTodas = false) {
  const deste = curtidas.filter((x) => x.conteudo_id === conteudoId);
  return { total: veTodas ? deste.length : null, curtiu: Boolean(userId) && deste.some((x) => x.user_id === userId) };
}

export type LinhaMelhorDoMes = { posicao: number; nome: string; pontos: number };

const normNome = (s: string): string => s.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Card «Melhor do mês» da TV: top 3 do ranking do mês (os mesmos pontos do ranking de campo, já com estornos, por isso check-outs
 * revertidos já não contam), só quem tem pontos > 0. Pessoas inativas (`inativos`, ids) ficam de fora e cadastros com o mesmo nome
 * somam-se numa só linha (trava da T51k). O servidor só lista à promotora os eventos dela, por isso o pódio só é real para quem vê a
 * equipa (`veTodas`); para os outros é vazio. `hoje` = AAAA-MM-DD em Luanda.
 */
export function melhorDoMes(eventos: readonly EventoRanking[], hoje: string, veTodas: boolean, inativos: ReadonlySet<string> = new Set(), cobreOMes = true): LinhaMelhorDoMes[] {
  if (!veTodas || !cobreOMes) return []; // sem todos os eventos do mês o pódio podia sair errado: melhor não mostrar
  const por = new Map<string, { nome: string; pontos: number }>();
  for (const l of quadroRanking(eventos, 'mes', hoje)) {
    if (inativos.has(l.colaboradorId) || l.total <= 0 || normNome(l.nome) === '' || l.nome === '—') continue;
    const k = normNome(l.nome);
    const e = por.get(k) ?? { nome: l.nome.trim().replace(/\s+/g, ' '), pontos: 0 };
    e.pontos += l.total;
    por.set(k, e);
  }
  return [...por.values()].sort((a, b) => b.pontos - a.pontos).slice(0, 3).map((e, i) => ({ posicao: i + 1, nome: e.nome, pontos: e.pontos }));
}

/** Os eventos vêm do mais recente para o mais antigo: já basta quando o último carregado é de antes do mês de `hoje` (ou não há mais). */
export function eventosJaCobremOMes(itens: readonly EventoRanking[], total: number | undefined, hoje: string): boolean {
  if (typeof total === 'number' && itens.length >= total) return true;
  const ultimo = itens[itens.length - 1];
  const d = ultimo ? diaDoEvento(ultimo.data_hora) : '';
  return d !== '' && d.slice(0, 7) < hoje.slice(0, 7);
}
