/** Regras puras do ecrã de venda direta (o servidor decide tudo; isto só valida o formulário antes de enviar). */
export type LinhaFormVenda = { produto_id: string; quantidade: string; preco: string };

export type CorpoFormVenda = {
  request_id: string;
  cliente_id: string;
  recebedor?: string;
  itens: { produto_id: string; quantidade: number; preco_unitario_kz?: number }[];
};

export type ResultadoForm = { ok: true; corpo: CorpoFormVenda } | { ok: false; erro: string };

function numero(texto: string): number {
  const t = texto.trim().replace(/\s/g, '').replace(',', '.');
  return t === '' ? Number.NaN : Number(t);
}

/** Valida as linhas e monta o corpo; preço vazio = preço de tabela (o servidor decide); nunca inventa quantidade nem preço. */
export function montarVendaDireta(f: { cliente_id: string; recebedor: string; request_id: string; linhas: LinhaFormVenda[] }): ResultadoForm {
  if (!f.cliente_id.trim()) return { ok: false, erro: 'Escolha o cliente.' };
  const linhas = f.linhas.filter((l) => l.produto_id.trim() || l.quantidade.trim() || l.preco.trim());
  if (!linhas.length) return { ok: false, erro: 'Acrescente pelo menos um produto.' };
  const vistos = new Set<string>();
  const itens: CorpoFormVenda['itens'] = [];
  for (const l of linhas) {
    if (!l.produto_id.trim()) return { ok: false, erro: 'Escolha o produto em todas as linhas.' };
    if (vistos.has(l.produto_id)) return { ok: false, erro: 'Produto repetido: junte as quantidades numa linha.' };
    vistos.add(l.produto_id);
    const quantidade = numero(l.quantidade);
    if (!Number.isFinite(quantidade) || quantidade <= 0) return { ok: false, erro: 'Indique a quantidade (maior que zero) em todas as linhas.' };
    const item: CorpoFormVenda['itens'][number] = { produto_id: l.produto_id, quantidade };
    if (l.preco.trim()) {
      const preco = numero(l.preco);
      if (!Number.isInteger(preco) || preco < 0) return { ok: false, erro: 'O preço é em Kz inteiros (ou deixe vazio para o preço de tabela).' };
      item.preco_unitario_kz = preco;
    }
    itens.push(item);
  }
  const recebedor = f.recebedor.trim();
  return { ok: true, corpo: { request_id: f.request_id, cliente_id: f.cliente_id, ...(recebedor ? { recebedor } : {}), itens } };
}

/** O administrador sem empresa escolhida («Todas as empresas») tem de escolher uma antes de registar; os restantes já têm a sua. */
export function precisaEscolherEmpresa(admin: boolean, empresaAtiva: string | null | undefined): boolean {
  return admin && !empresaAtiva;
}
