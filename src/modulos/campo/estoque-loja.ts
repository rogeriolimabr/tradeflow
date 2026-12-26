// Regras puras do stock e dos preços de loja (réplica de base44/shared/estoqueCampo.ts e ContagemStockCampo). Não lê nem grava nada.

export type MotivoAConfirmar = 'ZERO' | 'DECIMAL';

/** Um produto não se conta em fração: quantidade com decimais fica a confirmar (e sai dos totais). */
export const ehQuantidadeInteira = (q: number): boolean => Number.isFinite(q) && Number.isInteger(q);

/** Erro de uma quantidade contada: tem de ser número finito, não negativo. */
export function erroQuantidadeContada(q: number | null | undefined): string | null {
  if (!(typeof q === 'number' && Number.isFinite(q))) return 'Indica a quantidade contada.';
  if (q < 0) return 'A quantidade não pode ser negativa.';
  return null;
}

/** Motivo de uma contagem isolada: decimal ⇒ DECIMAL; caso contrário nenhum (o ZERO é do lote inteiro). */
export function motivoDaContagem(q: number): MotivoAConfirmar | null {
  return ehQuantidadeInteira(q) ? null : 'DECIMAL';
}

/** Motivo de um lote (todos os produtos da loja no dia): algum decimal ⇒ DECIMAL; tudo a zero ⇒ ZERO (provável erro de preenchimento). */
export function motivoDoLote(quantidades: number[]): MotivoAConfirmar | null {
  if (quantidades.some((q) => !ehQuantidadeInteira(q))) return 'DECIMAL';
  return quantidades.length > 0 && quantidades.every((q) => q === 0) ? 'ZERO' : null;
}

/** Só a contagem do próprio dia se corrige pela promotora; depois só a supervisão. */
export function erroCorrigirContagem(p: { veEquipa: boolean; dataContagem: string; hoje: string }): string | null {
  return p.veEquipa || p.dataContagem === p.hoje ? null : 'A contagem de outro dia só a supervisão corrige.';
}

/** Cobertura em dias = stock ÷ venda diária (0 sem vendas). */
export const coberturaDias = (stock: number, vendasDia: number): number => (vendasDia > 0 ? Math.round((stock / vendasDia) * 10) / 10 : 0);

/** Reposição sugerida pelo Base44: rutura ou cobertura < 7 dias; sugestão = vendas×7 − stock (mínimo 1; 6 sem vendas). */
export function reposicaoSugerida(p: { stock: number; vendasDia: number; rutura: boolean }): { precisa: boolean; cobertura: number; sugestao: number } {
  const semProduto = p.rutura || p.stock <= 0;
  const cobertura = coberturaDias(p.stock, p.vendasDia);
  const precisa = semProduto || (p.vendasDia > 0 && cobertura < 7);
  const sugestao = Math.max(1, Math.ceil(p.vendasDia > 0 ? p.vendasDia * 7 - p.stock : 6));
  return { precisa, cobertura, sugestao };
}

export type EstadoLinhaProduto = 'OK' | 'em_falta' | 'nao_listado' | 'nao_verificado';
/** Estado de um produto numa loja: loja sem leitura ⇒ nao_verificado; produto sem linha ⇒ nao_listado (nunca contam como rutura). */
export function estadoLinhaProduto(p: { lojaLida: boolean; item: { stock: number; rutura: boolean } | null }): EstadoLinhaProduto {
  if (!p.lojaLida) return 'nao_verificado';
  if (!p.item) return 'nao_listado';
  return p.item.rutura || p.item.stock <= 0 ? 'em_falta' : 'OK';
}

/** Participação da loja nos produtos-chave: sem leitura ⇒ sem_dados; algum chave que não está OK ⇒ comprometida. */
export function participacaoLoja(lojaLida: boolean, estadosChave: EstadoLinhaProduto[]): { estado: 'sem_dados' | 'comprometida' | 'completa'; faltam: number } {
  if (!lojaLida) return { estado: 'sem_dados', faltam: 0 };
  const faltam = estadosChave.filter((e) => e !== 'OK').length;
  return { estado: faltam ? 'comprometida' : 'completa', faltam };
}

export const ORIGENS_PRECO = ['confirmado', 'estimado', 'editado'] as const;
/** Preços da loja: não negativos e finitos; origem conhecida. Devolve erros por campo. */
export function errosPrecoLoja(p: { precoNosso: number | null; precoConcorrente: number | null; origem: string | null }): Record<string, string> {
  const e: Record<string, string> = {};
  const mau = (v: number | null) => v !== null && !(Number.isFinite(v) && v >= 0);
  if (mau(p.precoNosso)) e.preco_nosso = 'O preço não pode ser negativo.';
  if (mau(p.precoConcorrente)) e.preco_concorrente = 'O preço não pode ser negativo.';
  if (p.origem !== null && !(ORIGENS_PRECO as readonly string[]).includes(p.origem)) e.origem = 'Origem inválida.';
  return e;
}

/** Pedido de reposição: quantidade > 0. */
export function erroQuantidadePedido(q: number | null): string | null {
  return typeof q === 'number' && Number.isFinite(q) && q > 0 ? null : 'A quantidade tem de ser maior que zero.';
}
/** Atender ou cancelar: só a supervisão, só pedido aberto. */
export function erroDecidirReposicao(p: { veEquipa: boolean; estado: string }): { status: number; erro: string } | null {
  if (!p.veEquipa) return { status: 403, erro: 'Só a equipa de supervisão decide.' };
  return p.estado === 'ABERTO' ? null : { status: 409, erro: 'O pedido já foi decidido.' };
}

/** Motivo de cada contagem de um lote (loja+promotora+dia): lote todo a zero ⇒ ZERO em todas; senão cada uma pelo seu valor (decimal ⇒ DECIMAL). */
export function motivosDoLote(linhas: { id: string; quantidade: number }[]): Record<string, MotivoAConfirmar | null> {
  const lote = motivoDoLote(linhas.map((l) => l.quantidade));
  const r: Record<string, MotivoAConfirmar | null> = {};
  for (const l of linhas) r[l.id] = lote === 'ZERO' ? 'ZERO' : motivoDaContagem(l.quantidade);
  return r;
}

/** Confirmar um lote a zero: só a supervisão e só quando o motivo é ZERO (decimais corrigem-se, não se confirmam). */
export function erroConfirmarZero(p: { veEquipa: boolean; motivo: string | null }): { status: number; erro: string } | null {
  if (!p.veEquipa) return { status: 403, erro: 'Só a equipa de supervisão confirma.' };
  return p.motivo === 'ZERO' ? null : { status: 409, erro: 'Só se confirma uma contagem marcada «tudo a zero».' };
}

export type ContagemConsolidar = { loja_nome: string; produto: string; quantidade: number; a_confirmar: boolean; data: string; hora: string | null };
export type LojaConsolidada = { loja: string; produtos: { produto: string; quantidade: number; aConfirmar: boolean }[]; totalUnidades: number; aConfirmar: number };
/** Stock da ação por loja: vale a última contagem de cada produto; as «a confirmar» ficam listadas mas não entram nos totais. */
export function buildEstoqueAcao(contagens: ContagemConsolidar[]): { lojas: LojaConsolidada[]; totalUnidades: number; aConfirmar: number } {
  const ultima = new Map<string, ContagemConsolidar>();
  for (const c of contagens) {
    const k = `${c.loja_nome}\u0000${c.produto}`;
    const a = ultima.get(k);
    if (!a || `${c.data} ${c.hora ?? ''}` >= `${a.data} ${a.hora ?? ''}`) ultima.set(k, c);
  }
  const porLoja = new Map<string, LojaConsolidada>();
  for (const c of [...ultima.values()].sort((x, y) => x.loja_nome.localeCompare(y.loja_nome) || x.produto.localeCompare(y.produto))) {
    const l = porLoja.get(c.loja_nome) ?? { loja: c.loja_nome, produtos: [], totalUnidades: 0, aConfirmar: 0 };
    l.produtos.push({ produto: c.produto, quantidade: c.quantidade, aConfirmar: c.a_confirmar });
    if (c.a_confirmar) l.aConfirmar += 1; else l.totalUnidades += c.quantidade;
    porLoja.set(c.loja_nome, l);
  }
  const lojas = [...porLoja.values()];
  return { lojas, totalUnidades: lojas.reduce((s, l) => s + l.totalUnidades, 0), aConfirmar: lojas.reduce((s, l) => s + l.aConfirmar, 0) };
}

/**
 * Item de stock de uma visita (réplica do registo de `estoqueLoja`/registar do Base44): o stock é a quantidade digitada na prateleira
 * quando existe; senão frente + armazém; senão o stock informado. Rutura = marcada ou stock 0. Cobertura = stock ÷ vendas (0 sem vendas).
 */
export function calcularItemEstoque(p: { estoqueQtd: number | null; frente: number; armazem: number; stockInformado: number; rutura: boolean; vendas: number }): { stock: number; rutura: boolean; cobertura: number } {
  const stock = p.estoqueQtd !== null ? p.estoqueQtd : (p.frente || p.armazem ? p.frente + p.armazem : p.stockInformado);
  return { stock, rutura: p.rutura || stock === 0, cobertura: coberturaDias(stock, p.vendas) };
}

/* ---------- Resumo da visita à loja (réplica de VisitaLoja / base44/shared/relatorioVisita.ts e estoqueLoja) ---------- */
export const MIN_LINHAS_STOCK = 5;
export const VERSAO_RELATORIO = 'v1';
export type LinhaVisita = { produto_nome: string; categoria?: string | null; estoque_qtd: number | null; frente_unidades: number; armazem_unidades: number; stock_unidades: number; rutura: boolean; validade?: string | null; vendas_unidades: number; pvp_praticado: number; pvp_referencia: number; frente_facas: number };
export type FaltaRelatorio = { chave: 'stock_min' | 'fotos' | 'ruptura' | 'validade'; mensagem: string };

const ehLacteo = (i: LinhaVisita): boolean => /lact|latic|leite|iogur|queijo|manteiga|nata/i.test(`${i.categoria ?? ''} ${i.produto_nome}`);
/** Linha de stock válida: tem produto e quantidade digitada > 0, ou frente > 0. */
export const linhaValidaStock = (i: LinhaVisita): boolean => !!i.produto_nome && ((i.estoque_qtd ?? 0) > 0 || i.frente_unidades > 0);
const stockLinha = (i: LinhaVisita): number => (i.frente_unidades + i.armazem_unidades) || i.stock_unidades;

/**
 * Relatório obrigatório: mínimo de 5 linhas de stock (ou justificação de pelo menos 8 letras), pelo menos uma foto, rutura marcada nos
 * produtos sem stock e, se a ação o exige, validade nos lácteos. Devolve o que falta; vazio ⇒ completo.
 */
export function validarRelatorioVisita(p: { itens: LinhaVisita[]; temFoto: boolean; justificacao: string; exigeValidade: boolean }): { ok: boolean; faltam: FaltaRelatorio[]; linhas: number } {
  const linhas = p.itens.filter(linhaValidaStock).length;
  const temJustificacao = p.justificacao.trim().length >= 8;
  const faltam: FaltaRelatorio[] = [];
  if (!(linhas >= MIN_LINHAS_STOCK || temJustificacao)) {
    faltam.push({ chave: 'stock_min', mensagem: p.justificacao.trim() ? 'A justificação da loja sem sortido é muito curta (mínimo 8 letras).' : `Faltam ${MIN_LINHAS_STOCK - linhas} linha(s) de stock para fechar a visita (mínimo ${MIN_LINHAS_STOCK}), ou justifica a loja sem sortido.` });
  }
  if (!p.temFoto) faltam.push({ chave: 'fotos', mensagem: 'Tira pelo menos uma foto da loja antes de concluir a visita.' });
  if (p.itens.some((i) => stockLinha(i) === 0 && !i.rutura)) faltam.push({ chave: 'ruptura', mensagem: 'Marca a rutura nos produtos sem stock na prateleira.' });
  if (p.exigeValidade && p.itens.some((i) => ehLacteo(i) && !(i.validade ?? '').trim())) faltam.push({ chave: 'validade', mensagem: 'Preenche a validade dos produtos lácteos (leite, iogurte, queijo).' });
  return { ok: faltam.length === 0, faltam, linhas };
}
export const motivoIncompleto = (faltam: FaltaRelatorio[]): string => faltam.map((f) => f.mensagem).join(' | ');

/** Índice de saúde da loja (0–100): 40 pela falta de rutura, 22 pela frente (÷5), 13 preços ok, 12 material ok, 13 recência da visita anterior; −4 com concorrente. */
export function saudeLoja(p: { itensTotal: number; itensRutura: number; frente: number; precoOk: boolean; materialOk: boolean; concorrente: boolean; diasSemVisita: number | null }): number {
  const rutura = p.itensTotal > 0 ? p.itensRutura / p.itensTotal : 0;
  const frenteN = Math.min(1, Math.max(0, p.frente / 5));
  const d = p.diasSemVisita;
  const recencia = d === null ? 0.6 : d <= 3 ? 1 : d <= 7 ? 0.75 : d <= 14 ? 0.45 : 0.2;
  const score = 40 * (1 - rutura) + 22 * frenteN + 13 * (p.precoOk ? 1 : 0) + 12 * (p.materialOk ? 1 : 0) + 13 * recencia - (p.concorrente ? 4 : 0);
  return Math.max(0, Math.min(100, Math.round(score)));
}

const arred1 = (n: number): number => Math.round(n * 10) / 10;
export type ResumoVisita = { stockTotal: number; itensEmRutura: number; cobertura: number; frenteMedia: number; precoOk: boolean; foraDePreco: number; validadeCurta: number };
/** Totais da visita a partir das linhas: stock, rutura, cobertura média (só linhas com vendas), frente média, preços dentro de ±10% do PVP (80% das linhas) e validades até 30 dias. */
export function resumirVisita(itens: LinhaVisita[], diasAteValidade: (validade: string) => number | null): ResumoVisita {
  const comVendas = itens.filter((i) => i.vendas_unidades > 0).map((i) => i.stock_unidades / i.vendas_unidades);
  const comRef = itens.filter((i) => i.pvp_referencia > 0 && i.pvp_praticado > 0);
  const fora = comRef.filter((i) => Math.abs(i.pvp_praticado / i.pvp_referencia - 1) > 0.1).length;
  const validadeCurta = itens.filter((i) => {
    if (!i.validade || i.stock_unidades <= 0) return false;
    const d = diasAteValidade(i.validade);
    return d !== null && d <= 30;
  }).length;
  return {
    stockTotal: itens.reduce((s, i) => s + i.stock_unidades, 0),
    itensEmRutura: itens.filter((i) => i.rutura).length,
    cobertura: comVendas.length ? arred1(comVendas.reduce((s, v) => s + v, 0) / comVendas.length) : 0,
    frenteMedia: itens.length ? arred1(itens.reduce((s, i) => s + i.frente_facas, 0) / itens.length) : 0,
    precoOk: comRef.length ? comRef.length - fora >= comRef.length * 0.8 : true,
    foraDePreco: fora,
    validadeCurta,
  };
}

export type AlertaVisita = { tipo: 'RUTURA' | 'COBERTURA' | 'VALIDADE' | 'PRECO'; severidade: 'ALTA' | 'MEDIA'; titulo: string };
/** Alertas da visita: rutura (≥3 ⇒ alta), cobertura < 4 dias, validade curta e preço fora do PVP. */
export function alertasDaVisita(r: ResumoVisita): AlertaVisita[] {
  const a: AlertaVisita[] = [];
  if (r.itensEmRutura > 0) a.push({ tipo: 'RUTURA', severidade: r.itensEmRutura >= 3 ? 'ALTA' : 'MEDIA', titulo: `${r.itensEmRutura} produto(s) em rutura` });
  if (r.cobertura > 0 && r.cobertura < 4) a.push({ tipo: 'COBERTURA', severidade: 'ALTA', titulo: `Cobertura de ${r.cobertura} dia(s)` });
  if (r.validadeCurta > 0) a.push({ tipo: 'VALIDADE', severidade: 'MEDIA', titulo: `${r.validadeCurta} produto(s) com validade curta` });
  if (r.foraDePreco > 0) a.push({ tipo: 'PRECO', severidade: 'MEDIA', titulo: `${r.foraDePreco} produto(s) fora do PVP` });
  return a;
}

/** Pontos da visita: 6 + até 6 (1 por 2 linhas) + 2 com foto. */
export const pontosDaVisita = (linhas: number, temFoto: boolean): number => 6 + Math.min(6, Math.round(linhas / 2)) + (temFoto ? 2 : 0);
