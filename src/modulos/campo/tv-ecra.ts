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

export type DiarioPodioTv = { acao_id?: string | null; colaborador_id?: string | null; colaborador_nome?: string | null; acao_nome?: string | null; data?: string | null; status?: string | null; pontos_ganhos?: number | null };

/** Chave pessoa+dia+ação que liga um diário à presença cujo check-out foi revertido (os pontos desse dia são estornados). */
export const chaveDiaDaPessoa = (colaboradorId: string | null | undefined, data: string | null | undefined, acaoId?: string | null): string => `${colaboradorId ?? ''}|${data ?? ''}|${acaoId ?? ''}`;

export type PresencaRevertidaTv = { acao_id?: string | null; colaborador_id?: string | null; data?: string | null; checkout_revertido?: boolean | null; checkout_em?: string | null };

/** Dias com check-out revertido e ainda sem novo check-out (um check-out refeito depois da reversão volta a contar). */
export function diasRevertidos(presencas: readonly PresencaRevertidaTv[]): Set<string> {
  return new Set(presencas.filter((p) => p.checkout_revertido && !String(p.checkout_em ?? '').trim()).map((p) => chaveDiaDaPessoa(p.colaborador_id, p.data, p.acao_id)));
}

/** O pódio só é fiável com as listas completas: com mais registos no servidor do que os carregados, o card não se mostra (em vez de um vencedor errado). */
export const listaCompleta = (total: number | null | undefined, carregados: number): boolean => total == null || total <= carregados;

/**
 * Carrega os diários (já filtrados por FINALIZADO e ordenados do mais recente) página a página até sair do mês `mes` (AAAA-MM).
 * Se o limite de páginas for atingido, `total` é o do servidor (lista incompleta); senão é o que foi carregado.
 */
export async function paginarDiariosDoMes(mes: string, listarPagina: (pagina: number) => Promise<{ itens: DiarioPodioTv[]; total?: number }>, porPagina = 200, maxPaginas = 10): Promise<{ itens: DiarioPodioTv[]; total: number }> {
  const itens: DiarioPodioTv[] = [];
  let totalServidor = 0;
  for (let pagina = 1; pagina <= maxPaginas; pagina += 1) {
    const r = await listarPagina(pagina);
    if (pagina === 1) totalServidor = r.total ?? r.itens.length;
    itens.push(...r.itens);
    // O servidor repete a última página se se pedir além dela: parar quando já se tem tudo.
    if (r.itens.length < porPagina || itens.length >= totalServidor || (r.itens[r.itens.length - 1]?.data ?? '') < `${mes}-01`) return { itens, total: itens.length };
  }
  return { itens, total: totalServidor };
}

/**
 * Card «Melhor do mês» do ecrã `/tv`: só os diários FINALIZADOS entram (os pontos do dia só existem aí), com a ação como «loja».
 * Só contam colaboradores ATIVOS (`ativos` = ids; inativos e arquivados ficam de fora) e os dias com check-out revertido (`revertidos`, chaves de `chaveDiaDaPessoa`) são descontados.
 * O servidor só lista à promotora os diários dela, por isso o card só é real para quem vê a equipa (`veTodas`); para os outros é `null`.
 */
export function melhorDoMesParaTv(diarios: readonly DiarioPodioTv[], hoje: string, veTodas: boolean, ativos: ReadonlySet<string>, revertidos: ReadonlySet<string> = new Set()): { podio: LinhaPodioTv[]; sem_dados: boolean } | null {
  if (!veTodas) return null;
  const registos: RegistoPodioTv[] = diarios
    .filter((d) => d.status === 'FINALIZADO' && d.colaborador_id && ativos.has(d.colaborador_id))
    .map((d) => ({ colaborador_id: d.colaborador_id, colaborador_nome: d.colaborador_nome, ponto: d.acao_nome, data: d.data, pontos_ganhos: d.pontos_ganhos, checkout_revertido: revertidos.has(chaveDiaDaPessoa(d.colaborador_id, d.data, d.acao_id)) }));
  return podioMelhorDoMes(registos, hoje.slice(0, 7));
}
