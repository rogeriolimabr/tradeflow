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
