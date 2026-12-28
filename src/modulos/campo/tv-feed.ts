/** Regras puras do feed da TV (réplica de tvTradeFlowFeed do Base44, app Campo): ordem dos conteúdos, ranking de cupões do dia e letreiro. */

/** Prioridade por categoria (menor = primeiro): Melhor do mês, Institucional, Abertura; as outras ficam a 2. */
const PRIORIDADE: Record<string, number> = { MELHOR_NOVEMBRO: -1, MELHOR_MES: -1, INSTITUCIONAL: 0, ABERTURA: 1 };
/** Ordem das restantes (regra do dono 03/12): destaques, episódios, informação, documentos, motivação; desconhecida = 9. */
const ORDEM_CATEGORIA: Record<string, number> = { EPISODIO: 3, COMMERCIAL: 3, TREINAMENTO: 4, FOTO_ACAO: 4, INFORMACAO: 5, DOCUMENTO: 6, MOTIVACAO: 7 };

export type ConteudoOrdemTv = { categoria: string; destaque?: boolean | null; ordem?: number | null };

/** Sequência de um canal: institucional → abertura → destaques → categorias na ordem do dono → campo «ordem». Não altera a lista recebida. */
export function ordenarConteudosTv<T extends ConteudoOrdemTv>(conteudos: readonly T[]): T[] {
  return [...conteudos].sort((a, b) => {
    const pa = PRIORIDADE[a.categoria] ?? 2; const pb = PRIORIDADE[b.categoria] ?? 2;
    if (pa !== pb) return pa - pb;
    if (Boolean(a.destaque) !== Boolean(b.destaque)) return a.destaque ? -1 : 1;
    const oa = ORDEM_CATEGORIA[a.categoria] ?? 9; const ob = ORDEM_CATEGORIA[b.categoria] ?? 9;
    if (oa !== ob) return oa - ob;
    return Number(a.ordem ?? 0) - Number(b.ordem ?? 0);
  });
}

export type TrocaCupaoTv = { promotora_nome?: string | null; loja_nome?: string | null; qtd_vouchers?: number | null; anulado?: boolean | null };
export type LinhaRankingCupoes = { posicao: number; nome: string; loja: string; cupoes: number; compras: number };

/** Ranking do dia por cupões entregues (trocas anuladas e sem nome não contam; top 10; empate por ordem de chegada). */
export function rankingCupoesDiario(trocas: readonly TrocaCupaoTv[], limite = 10): { total: number; ranking: LinhaRankingCupoes[] } {
  const por = new Map<string, { nome: string; loja: string; cupoes: number; compras: number }>();
  let total = 0;
  for (const t of trocas) {
    if (t.anulado) continue;
    const nome = String(t.promotora_nome ?? '').trim();
    if (!nome) continue;
    const q = Math.max(0, Math.trunc(Number(t.qtd_vouchers) || 0));
    const e = por.get(nome) ?? { nome, loja: String(t.loja_nome ?? ''), cupoes: 0, compras: 0 };
    e.cupoes += q; e.compras += 1; total += q;
    por.set(nome, e);
  }
  const ranking = [...por.values()].sort((a, b) => b.cupoes - a.cupoes).slice(0, limite).map((e, i) => ({ posicao: i + 1, ...e }));
  return { total, ranking };
}

export type PresencaTv = { pessoa: string; entrou: boolean; saiu: boolean; estado?: string | null };

/** Quem ainda não fez check-in (escalado sem presença) e quem está em campo sem check-out (saída sem concluir/antecipada não conta). */
export function alertasPresencaTv(escalados: readonly string[], presencas: readonly PresencaTv[]): { semCheckin: string[]; semCheckout: string[] } {
  const chave = (s: string) => s.trim().toLowerCase();
  const presentes = new Set(presencas.map((p) => chave(p.pessoa)));
  const semCheckin = escalados.map((n) => n.trim()).filter((n) => n && !presentes.has(chave(n)));
  const semCheckout = presencas.filter((p) => p.pessoa.trim() && p.entrou && !p.saiu && p.estado !== 'SAIU_SEM_CONCLUIR' && p.estado !== 'SAIDA_ANTECIPADA').map((p) => p.pessoa.trim());
  return { semCheckin, semCheckout };
}

export type DadosLetreiroTv = { lojasRuptura: number; lojasConcorrencia: number; vendasUnidades: number; abordagens: number; clientesNovos: number; cuponsTotal: number; semCheckin: string[]; semCheckout: string[] };

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const nomes = (l: string[]) => `${l.slice(0, 3).join(', ')}${l.length > 3 ? '…' : ''}`;

/** Frases do letreiro rolante da TV (só o que tem dados; sem nada = aviso de que aguarda visitas). */
export function insightsLetreiroTv(d: DadosLetreiroTv): string[] {
  const l: string[] = [];
  if (d.cuponsTotal > 0) l.push(`${d.cuponsTotal} cupões entregues no total hoje`);
  if (d.lojasRuptura > 0) l.push(`${d.lojasRuptura} ${plural(d.lojasRuptura, 'loja com ruptura', 'lojas com ruptura')}`);
  if (d.lojasConcorrencia > 0) l.push(`Concorrência em ${d.lojasConcorrencia} ${plural(d.lojasConcorrencia, 'loja', 'lojas')}`);
  if (d.vendasUnidades > 0) l.push(`${d.vendasUnidades} vendas hoje`);
  if (d.abordagens > 0) l.push(`${d.abordagens} abordagens`);
  if (d.clientesNovos > 0) l.push(`${d.clientesNovos} clientes novos`);
  if (d.semCheckin.length) l.push(`⚠ ${d.semCheckin.length} ${plural(d.semCheckin.length, 'promotora sem check-in', 'promotoras sem check-in')}: ${nomes(d.semCheckin)}`);
  if (d.semCheckout.length) l.push(`⏳ ${d.semCheckout.length} ${plural(d.semCheckout.length, 'promotora sem check-out', 'promotoras sem check-out')}: ${nomes(d.semCheckout)}`);
  return l.length ? l : ['Sem dados de campo hoje — aguardando visitas'];
}

export type RegistoPodioTv = { colaborador_id?: string | null; colaborador_nome?: string | null; ponto?: string | null; data?: string | null; pontos_ganhos?: number | null; checkout_revertido?: boolean | null };
export type LinhaPodioTv = { nome: string; pontos: number; loja: string; dias: number };

const normNome = (s: string | null | undefined): string => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Card «Melhor do mês» (réplica do pódio de tvTradeFlowFeed): soma os pontos do mês (AAAA-MM) por pessoa, ignora check-outs
 * revertidos e pessoas inativas, junta cadastros com o mesmo nome (conta uma vez), loja = a mais frequente, top 3 por pontos.
 */
export function podioMelhorDoMes(registos: readonly RegistoPodioTv[], mes: string, inativos: ReadonlySet<string> = new Set()): { podio: LinhaPodioTv[]; sem_dados: boolean } {
  const por = new Map<string, { nome: string; pontos: number; dias: number; lojas: Map<string, number> }>();
  for (const r of registos) {
    if (r.checkout_revertido || !String(r.data ?? '').startsWith(`${mes}-`)) continue;
    if (r.colaborador_id && inativos.has(r.colaborador_id)) continue;
    const chave = normNome(r.colaborador_nome);
    if (!chave) continue;
    const e = por.get(chave) ?? { nome: String(r.colaborador_nome).trim().replace(/\s+/g, ' '), pontos: 0, dias: 0, lojas: new Map<string, number>() };
    e.pontos += Number(r.pontos_ganhos) || 0;
    e.dias += 1;
    const loja = String(r.ponto ?? '').trim();
    if (loja) e.lojas.set(loja, (e.lojas.get(loja) ?? 0) + 1);
    por.set(chave, e);
  }
  const podio = [...por.values()].map((e) => ({ nome: e.nome, pontos: e.pontos, dias: e.dias, loja: [...e.lojas.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' }))
    .sort((a, b) => b.pontos - a.pontos).slice(0, 3);
  return { podio, sem_dados: podio.length === 0 };
}
