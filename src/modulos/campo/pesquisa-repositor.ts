// Regras puras da pesquisa do repositor/promotor (réplica de pesquisaRepositorBlocos.ts e
// registrarPesquisaRepositor do Base44) e do preço da concorrência na loja (gerirPrecoConcorrenteLoja).

export const MAX_TEXTO = 140;
export const MAX_PRODUTOS_FALTA = 10;
export const MAX_LOJAS_DIA = 20;
export const MAX_ENTRADAS = 20;
export const MAX_DIFICULDADES = 6;

export const DIFICULDADES = [
  'Falta de produto no armazém', 'Falta no CD', 'Loja fechada', 'Tempo insuficiente', 'Falta de material', 'Outra',
] as const;

export interface LojaDia { loja_id: string; loja_nome: string }
export interface ProdutoFalta { produto_id: string; nome: string }
export interface Entrada { produto: string; quantidade: number; hora: string; deu_tempo_repor: boolean }
export interface PlanoLoja { loja_id: string; loja_nome: string; ordem: number }

export interface Pesquisa {
  autor_nome?: string; data?: string; loja?: string;
  lojas_dia?: LojaDia[];
  fez_reposicao?: boolean; organizou_frente?: boolean; verificou_armazem?: boolean;
  qtd_produtos_verificados?: number; o_que_fiz_obs?: string;
  ruptura_total_qtd?: number; abaixo_minimo_qtd?: number; produtos_falta?: ProdutoFalta[]; ruptura_obs?: string;
  recebeu_mercadoria?: boolean; entradas?: Entrada[];
  dificuldades?: string[]; dificuldade_descricao?: string;
  primeira_acao_amanha?: string; loja_prevista?: string; sem_plano?: boolean; plano_amanha?: PlanoLoja[];
}

export interface ResultadoValidacao { ok: boolean; bloco?: 'lojas_dia' | 'o_que_fiz' | 'amanha'; mensagem?: string }

/** Blocos obrigatórios: 1 (pelo menos uma loja), 2 (algo feito) e 6 (primeira ação de amanhã). 3, 4 e 5 são livres. */
export function validarObrigatorios(p: Pesquisa): ResultadoValidacao {
  if (!(p.lojas_dia ?? []).length) return { ok: false, bloco: 'lojas_dia', mensagem: 'Selecciona pelo menos 1 loja do dia.' };
  const b2 = p.fez_reposicao || p.organizou_frente || p.verificou_armazem || (p.qtd_produtos_verificados ?? 0) > 0;
  if (!b2) return { ok: false, bloco: 'o_que_fiz', mensagem: 'Preenche o Bloco 2 — O Que Fiz.' };
  if (!p.primeira_acao_amanha || !p.primeira_acao_amanha.trim()) return { ok: false, bloco: 'amanha', mensagem: 'Preenche a primeira ação de amanhã (Bloco 6).' };
  return { ok: true };
}

const simNao = (v?: boolean) => (v ? 'Sim' : 'Não');

/** Texto do relatório do dia (formato WhatsApp), sempre gerado no servidor. */
export function gerarRelatorioTexto(p: Pesquisa, empresaNome?: string): string {
  const l: string[] = [];
  l.push(`📋 RELATÓRIO DO DIA — ${p.autor_nome ?? ''} | ${p.data ?? ''}`);
  if (empresaNome) l.push(`Empresa: ${empresaNome}`);
  l.push(`Loja: ${p.loja || (p.lojas_dia ?? [])[0]?.loja_nome || '—'}`, '', '1️⃣ LOJAS DO DIA');
  (p.lojas_dia ?? []).forEach((x) => l.push(`- ${x.loja_nome || x.loja_id}`));
  l.push('', '2️⃣ O QUE FIZ', `- Reposição: ${simNao(p.fez_reposicao)}`, `- Frente organizada: ${simNao(p.organizou_frente)}`,
    `- Armazém verificado: ${simNao(p.verificou_armazem)}`, `- Produtos verificados: ${p.qtd_produtos_verificados || 0}`);
  if (p.o_que_fiz_obs) l.push(`- Obs: ${p.o_que_fiz_obs}`);
  l.push('', '3️⃣ RUPTURAS', `- Ruptura total: ${p.ruptura_total_qtd || 0}`, `- Abaixo do mínimo: ${p.abaixo_minimo_qtd || 0}`);
  if ((p.produtos_falta ?? []).length) l.push(`- Produtos em falta: ${(p.produtos_falta ?? []).map((x) => x.nome).join(', ')}`);
  if (p.ruptura_obs) l.push(`- Obs: ${p.ruptura_obs}`);
  l.push('', '4️⃣ O QUE ENTROU', `- Recebeu mercadoria: ${simNao(p.recebeu_mercadoria)}`);
  if (p.recebeu_mercadoria) (p.entradas ?? []).forEach((e) => l.push(`  - ${e.produto || '—'} — qtd ${e.quantidade || 0} — ${e.hora || ''} — Deu tempo de repor: ${simNao(e.deu_tempo_repor)}`));
  l.push('', '5️⃣ DIFICULDADE');
  if ((p.dificuldades ?? []).length) l.push(`- ${(p.dificuldades ?? []).join(', ')}`);
  if (p.dificuldade_descricao) l.push(`- ${p.dificuldade_descricao}`);
  l.push('', '6️⃣ AMANHÃ', `- Primeira ação: ${p.primeira_acao_amanha || '—'}`, `- Loja prevista: ${p.loja_prevista || '—'}`);
  if ((p.plano_amanha ?? []).length) {
    l.push(`- Plano de amanhã: ${(p.plano_amanha ?? []).length} lojas`);
    (p.plano_amanha ?? []).forEach((x) => l.push(`  ${x.ordem}. ${x.loja_nome || x.loja_id}`));
  } else if (p.sem_plano) l.push('- Plano de amanhã: SEM PLANO (pedir à coordenação)');
  return l.join('\n');
}

/** Corta o texto livre ao limite do Base44 (140). */
// tipo-unknown: texto livre vindo de fora
export const cortar = (v: unknown, n: number = MAX_TEXTO): string => String(v ?? '').slice(0, n);

// ---------- Preço da concorrência por loja ----------
export const MOTIVOS_PRECO = ['promocao', 'aumento_fornecedor', 'correcao_erro', 'outro'] as const;
export type MotivoPreco = (typeof MOTIVOS_PRECO)[number];

export interface PrecoGuardado { preco: number | null; nao_tem_na_loja: boolean; historico: HistoricoPreco[] }
export interface HistoricoPreco {
  data: string; autor_id: string; autor_nome: string; preco_anterior: number | null; preco_novo: number | null;
  nao_tinha_anterior: boolean; nao_tem_novo: boolean; motivo: MotivoPreco;
}
// tipo-unknown: o corpo vem de fora; preco e motivo são validados nas funções abaixo
export interface EntradaPreco { preco?: unknown; nao_tem?: boolean; motivo?: unknown }

/** Preço válido: número finito > 0 (o «não tem na loja» dispensa preço). */
export function erroPreco(e: EntradaPreco): string | null {
  if (e.nao_tem) return null;
  const n = Number(e.preco);
  return Number.isFinite(n) && n > 0 && e.preco !== null && e.preco !== '' ? null : 'Preço inválido';
}

/**
 * Grava um preço: primeira gravação não tem histórico; alterar um preço já guardado acrescenta uma linha
 * (antes, depois, autor, motivo — «outro» se não houver). Devolve o novo estado.
 */
export function aplicarPreco(existente: PrecoGuardado | null, e: EntradaPreco, agora: string, autor: { id: string; nome: string }): PrecoGuardado {
  const nao_tem = e.nao_tem === true;
  const preco = nao_tem ? null : Number(e.preco);
  if (!existente) return { preco, nao_tem_na_loja: nao_tem, historico: [] };
  const motivo = (MOTIVOS_PRECO as readonly string[]).includes(String(e.motivo)) ? (e.motivo as MotivoPreco) : 'outro';
  const linha: HistoricoPreco = {
    data: agora, autor_id: autor.id, autor_nome: autor.nome, preco_anterior: existente.preco ?? null, preco_novo: preco,
    nao_tinha_anterior: existente.nao_tem_na_loja === true, nao_tem_novo: nao_tem, motivo,
  };
  return { preco, nao_tem_na_loja: nao_tem, historico: [...existente.historico, linha] };
}

/** Dias desde a última confirmação (alerta de 30 dias do Base44); sem confirmação = null. */
export function diasDesdeConfirmacao(confirmadoEm: string | null | undefined, agora: string): number | null {
  if (!confirmadoEm) return null;
  return Math.floor((Date.parse(agora) - Date.parse(confirmadoEm)) / 86_400_000);
}

export const FUNCOES_COM_PESQUISA_OBRIGATORIA = ['repositor', 'promotor'] as const;

export interface EstadoPesquisaObrigatoria { obrigatoria: boolean; preenchida: boolean; indeterminado: boolean }

/**
 * Réplica de verificarPesquisaObrigatoria: só repositor/promotor estão sujeitos; conta qualquer registo de hoje
 * que não seja DUPLICADA; uma falha de leitura (registos = null) é «indeterminado» e nunca bloqueia ninguém.
 */
export function pesquisaObrigatoria(funcao: string | null | undefined, registosDeHoje: { status?: string }[] | null): EstadoPesquisaObrigatoria {
  const f = String(funcao ?? '').toLowerCase();
  if (!(FUNCOES_COM_PESQUISA_OBRIGATORIA as readonly string[]).includes(f)) return { obrigatoria: false, preenchida: true, indeterminado: false };
  if (registosDeHoje === null) return { obrigatoria: true, preenchida: false, indeterminado: true };
  return { obrigatoria: true, preenchida: registosDeHoje.some((r) => r.status !== 'DUPLICADA'), indeterminado: false };
}

/** O check-in só fica bloqueado quando a pesquisa é obrigatória, não foi feita e a leitura não falhou. */
export function bloqueiaCheckin(e: EstadoPesquisaObrigatoria): boolean {
  return e.obrigatoria && !e.preenchida && !e.indeterminado;
}

// Painel de pesquisas do repositor (réplica de carregarPainelPesquisasRepositor do Base44).
export const PERFIS_PAINEL_PESQUISAS = ['admin', 'misto', 'coordenador'] as const;
export const MAX_PESQUISAS_PAINEL = 200;
export const FUNCOES_ESPERADAS = ['repositor', 'promotor'] as const;

export function podeVerPainelPesquisas(perfil: string | null | undefined): boolean {
  return (PERFIS_PAINEL_PESQUISAS as readonly string[]).includes(String(perfil ?? '').toLowerCase());
}

// Coordenador vê sempre só a sua empresa (ignora o pedido); sem empresa na conta devolve null = recusar
// (falha fechada, P6). Admin/misto escolhe, vazio = todas.
export function empresaDoPainel(perfil: string, pedida: string | null | undefined, daConta: string | null | undefined): string | null {
  if (String(perfil).toLowerCase() === 'coordenador') return daConta ? String(daConta) : null;
  return String(pedida ?? '');
}

export interface FiltroPainel { empresa_id?: string; de?: string; ate?: string; loja?: string; pessoa?: string }
export interface LinhaPesquisa { cliente_id?: string; data?: string; loja?: string; autor_nome?: string; autor_id?: string }

// Filtros do Base44: empresa, intervalo de datas inclusivo, loja e autor por igualdade exata.
export function pesquisaPassaFiltro(p: LinhaPesquisa, f: FiltroPainel): boolean {
  const d = String(p.data ?? '');
  if (f.empresa_id && p.cliente_id !== f.empresa_id) return false;
  if (f.de && !(d >= f.de)) return false;
  if (f.ate && !(d <= f.ate)) return false;
  if (f.loja && p.loja !== f.loja) return false;
  if (f.pessoa && p.autor_nome !== f.pessoa) return false;
  return true;
}

export interface PainelPesquisas { total_enviadas: number; esperadas: number; por_pessoa: Record<string, number>; pesquisas: number }

// Esperadas = colaboradores da empresa com função repositor/promotor (headcount; só com empresa escolhida).
export function montarPainel<T extends LinhaPesquisa>(
  todas: T[], f: FiltroPainel, colaboradores: { cliente_id?: string; funcao?: string }[],
): Omit<PainelPesquisas, 'pesquisas'> & { pesquisas: T[] } {
  const filtradas = todas.filter((p) => pesquisaPassaFiltro(p, f));
  const por_pessoa: Record<string, number> = {};
  for (const p of filtradas) {
    const k = String(p.autor_nome || p.autor_id || '—');
    por_pessoa[k] = (por_pessoa[k] || 0) + 1;
  }
  const esperadas = f.empresa_id
    ? colaboradores.filter((c) => c.cliente_id === f.empresa_id && (FUNCOES_ESPERADAS as readonly string[]).includes(String(c.funcao))).length
    : 0;
  return { total_enviadas: filtradas.length, esperadas, por_pessoa, pesquisas: filtradas.slice(0, MAX_PESQUISAS_PAINEL) };
}
