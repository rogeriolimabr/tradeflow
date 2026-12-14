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
