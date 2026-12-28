/** Regras puras do ecrã da TV TradeFlow (o servidor guarda e valida; isto só decide o que se mostra e em que ordem). */
import { mesmoNomeCanal } from './tv.ts';
import { ordenarConteudosTv, podioMelhorDoMes, type LinhaPodioTv, type RegistoPodioTv } from './tv-feed.ts';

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

export type DiarioPodioTv = { colaborador_id?: string | null; colaborador_nome?: string | null; acao_nome?: string | null; data?: string | null; status?: string | null; pontos_ganhos?: number | null };

/** Chave pessoa+dia que liga um diário à presença cujo check-out foi revertido (os pontos desse dia são estornados). */
export const chaveDiaDaPessoa = (colaboradorId: string | null | undefined, data: string | null | undefined): string => `${colaboradorId ?? ''}|${data ?? ''}`;

/**
 * Card «Melhor do mês» do ecrã `/tv`: só os diários FINALIZADOS entram (os pontos do dia só existem aí), com a ação como «loja».
 * Mantém as travas do pódio (T51k): `inativos` (ids) não contam e os dias com check-out revertido (`revertidos`, chaves de `chaveDiaDaPessoa`) são descontados.
 * O servidor só lista à promotora os diários dela, por isso o card só é real para quem vê a equipa (`veTodas`); para os outros é `null`.
 */
export function melhorDoMesParaTv(diarios: readonly DiarioPodioTv[], hoje: string, veTodas: boolean, inativos: ReadonlySet<string> = new Set(), revertidos: ReadonlySet<string> = new Set()): { podio: LinhaPodioTv[]; sem_dados: boolean } | null {
  if (!veTodas) return null;
  const registos: RegistoPodioTv[] = diarios
    .filter((d) => d.status === 'FINALIZADO')
    .map((d) => ({ colaborador_id: d.colaborador_id, colaborador_nome: d.colaborador_nome, ponto: d.acao_nome, data: d.data, pontos_ganhos: d.pontos_ganhos, checkout_revertido: revertidos.has(chaveDiaDaPessoa(d.colaborador_id, d.data)) }));
  return podioMelhorDoMes(registos, hoje.slice(0, 7), inativos);
}
