/** Regras puras do ecrã de devolução de cliente (o servidor decide tudo: limites, stock, abate; isto só valida o formulário). */
export const MOTIVO_MINIMO = 5;
export type CondicaoDevolucao = 'CONFORME' | 'DANIFICADA' | 'NAO_CONFERIDA';
export type LinhaFormDevolucao = { produto_id: string; quantidade: string; condicao: CondicaoDevolucao };

export type CorpoFormDevolucao = {
  request_id: string;
  pedido_id: string;
  motivo: string;
  recebedor_user_id: string;
  itens: { produto_id: string; quantidade: number; condicao: CondicaoDevolucao }[];
};
export type ResultadoForm = { ok: true; corpo: CorpoFormDevolucao } | { ok: false; erro: string };

function numero(texto: string): number {
  const t = texto.trim().replace(/\s/g, '').replace(',', '.');
  return t === '' ? Number.NaN : Number(t);
}

/** Valida as linhas e monta o corpo; nunca inventa quantidade; produto repetido pede para juntar as quantidades. */
export function montarDevolucao(f: { pedido_id: string; motivo: string; recebedor_user_id: string; request_id: string; linhas: LinhaFormDevolucao[] }): ResultadoForm {
  if (!f.pedido_id.trim()) return { ok: false, erro: 'Escolha o pedido.' };
  const motivo = f.motivo.trim();
  if (motivo.length < MOTIVO_MINIMO) return { ok: false, erro: `Indique o motivo (pelo menos ${MOTIVO_MINIMO} letras).` };
  if (!f.recebedor_user_id.trim()) return { ok: false, erro: 'Escolha quem recebeu a mercadoria.' };
  const linhas = f.linhas.filter((l) => l.produto_id.trim() || l.quantidade.trim());
  if (!linhas.length) return { ok: false, erro: 'Acrescente pelo menos um produto.' };
  const vistos = new Set<string>();
  const itens: CorpoFormDevolucao['itens'] = [];
  for (const l of linhas) {
    if (!l.produto_id.trim()) return { ok: false, erro: 'Escolha o produto em todas as linhas.' };
    if (vistos.has(l.produto_id)) return { ok: false, erro: 'Produto repetido: junte as quantidades numa linha.' };
    vistos.add(l.produto_id);
    const quantidade = numero(l.quantidade);
    if (!Number.isFinite(quantidade) || quantidade <= 0) return { ok: false, erro: 'Indique a quantidade (maior que zero) em todas as linhas.' };
    itens.push({ produto_id: l.produto_id, quantidade, condicao: l.condicao });
  }
  return { ok: true, corpo: { request_id: f.request_id, pedido_id: f.pedido_id, motivo, recebedor_user_id: f.recebedor_user_id, itens } };
}

/** Frase do resultado: só o conforme repõe stock; reenvio devolve o já registado. */
export function resumoDevolucao(r: { devolucoes?: { condicao?: string; valor_abatido?: number }[]; _repetido?: boolean }): string {
  const d = r.devolucoes ?? [];
  const conformes = d.filter((x) => x.condicao === 'CONFORME').length;
  const abatido = d.reduce((s, x) => s + (Number(x.valor_abatido) || 0), 0);
  const partes = [`${d.length} linha(s) registada(s)`, `${conformes} reposta(s) em stock`];
  if (abatido > 0) partes.push(`${Math.round(abatido).toLocaleString('pt-PT')} Kz abatidos à venda`);
  return r._repetido ? `Já estava registada: ${partes.join(', ')}.` : `${partes.join(', ')}.`;
}
