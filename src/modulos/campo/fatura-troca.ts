// Regras puras da fatura de troca de vouchers (réplica de FaturaTroca / cupoesTroca do Base44). Não lê nem grava nada.

/** Número como o Base44 normaliza: maiúsculas, sem espaços, hífens, barras nem pontos (zeros à esquerda preservados). */
export function normalizarNumeroFatura(n: string | null | undefined): string {
  return (n ?? '').toUpperCase().replace(/[\s\-/.\\]/g, '');
}

/** Chave de duplicidade: normalizado sem zeros à esquerda (00123 = 123 = 12-3 → 123). Só zeros fica «0». */
export function numeroMatchFatura(n: string | null | undefined): string {
  const x = normalizarNumeroFatura(n);
  const s = x.replace(/^0+/, '');
  return s === '' && x !== '' ? '0' : s;
}

const FOTO_HASH = /^[0-9a-f]{64}$/;

/** Validação dos campos que a promotora lança. */
// tipo-unknown: o valor vem de um formulário e é validado aqui
export function errosFatura(o: { numero: string | null | undefined; loja: string | null | undefined; valorKz: unknown; fotoHash: string | null | undefined; dataFatura: string | null | undefined }): Record<string, string> {
  const e: Record<string, string> = {};
  const norm = normalizarNumeroFatura(o.numero);
  if (!norm) e.numero_original = 'Escreva o número da fatura.';
  else if (norm.length > 40) e.numero_original = 'Número demasiado longo.';
  if (!(o.loja ?? '').trim()) e.loja_nome = 'Indique a loja.';
  if (o.valorKz !== undefined && o.valorKz !== null && o.valorKz !== '' && !(typeof o.valorKz === 'number' && Number.isFinite(o.valorKz) && o.valorKz >= 0)) e.valor_kz = 'Valor inválido.';
  if (o.fotoHash && !FOTO_HASH.test(o.fotoHash.toLowerCase())) e.foto_hash = 'Hash da foto inválido (SHA-256).';
  if (o.dataFatura && !/^\d{4}-\d{2}-\d{2}$/.test(o.dataFatura)) e.data_fatura = 'Data inválida.';
  return e;
}

export type FaturaAnterior = { id: string; estado: string; numero_match: string; loja_nome: string; data_fatura: string | null; foto_hash: string | null };

/**
 * Duplicidade dentro da ação (anuladas não contam). Mesmo número noutra loja ou noutro dia é outra compra → conflito 409.
 * Mesmo número, loja e dia é a mesma compra (pode gerar vários cupões, regra do dono 01/12/2026): aceita;
 * se a foto (hash) também repete, fica a marca `foto_reutilizada_mesma_fatura` para o supervisor.
 */
export function decidirFatura(nova: { numeroMatch: string; loja: string; dataFatura: string | null; fotoHash: string | null }, anteriores: FaturaAnterior[], norm: (s: string) => string = (s) => s.trim().toLowerCase()): { erro?: string; fotoReutilizada: boolean } {
  const mesmas = anteriores.filter((f) => f.estado !== 'ANULADA' && f.numero_match === nova.numeroMatch);
  let reutilizada = false;
  for (const f of mesmas) {
    const mesmaCompra = norm(f.loja_nome) === norm(nova.loja) && (f.data_fatura ?? '') === (nova.dataFatura ?? '');
    if (!mesmaCompra) return { erro: 'Este número de fatura já foi usado nesta ação noutra compra.', fotoReutilizada: false };
    if (nova.fotoHash && f.foto_hash === nova.fotoHash) reutilizada = true;
  }
  return { fotoReutilizada: reutilizada };
}

/** Conferir/anular: só a supervisão, uma só vez (fatura em revisão). Anular exige motivo de pelo menos 5 caracteres. */
export function erroConferirFatura(o: { veEquipa: boolean; estado: string; anular: boolean; motivo: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão confere faturas.' };
  if (o.estado !== 'EM_REVISAO') return { status: 409, erro: 'Esta fatura já foi conferida.' };
  if (o.anular && (o.motivo ?? '').trim().length < 5) return { status: 422, erro: 'Escreva o motivo da recusa (mínimo 5 caracteres).' };
  return null;
}
