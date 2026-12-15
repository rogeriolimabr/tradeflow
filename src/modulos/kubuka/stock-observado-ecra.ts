/** Regras puras do ecrã do stock observado nas lojas (só leitura; não mexe no saldo oficial). */
export type ObservadoEcra = { id: string; data?: string | null; cliente_nome?: string | null; produto_nome?: string | null; sku?: string | null; quantidade_obs?: number | string | null; ruptura?: boolean | null; concorrente?: string | null; arquivado?: boolean };

const viva = (o: ObservadoEcra) => !o.arquivado;

export type ResumoObservado = { registos: number; rupturas: number; clientes: number; produtos: number };

/** Registos, rupturas e quantos clientes e produtos distintos (por nome, sem diferenciar maiúsculas) aparecem. */
export function resumirObservado(obs: readonly ObservadoEcra[]): ResumoObservado {
  const v = obs.filter(viva);
  const distintos = (f: (o: ObservadoEcra) => string | null | undefined) => new Set(v.map((o) => (f(o) ?? '').trim().toLowerCase()).filter(Boolean)).size;
  return { registos: v.length, rupturas: v.filter((o) => o.ruptura === true).length, clientes: distintos((o) => o.cliente_nome), produtos: distintos((o) => o.sku || o.produto_nome) };
}

export type ProdutoRuptura = { produto: string; vezes: number; ultima: string };

/** Produtos mais vezes vistos em ruptura (mais vezes primeiro; empate pela visita mais recente, depois pelo nome). */
export function produtosEmRuptura(obs: readonly ObservadoEcra[], limite = 10): ProdutoRuptura[] {
  const m = new Map<string, ProdutoRuptura>();
  for (const o of obs.filter((x) => viva(x) && x.ruptura === true)) {
    const produto = (o.produto_nome || o.sku || '').trim();
    if (!produto) continue;
    const chave = produto.toLowerCase();
    const atual = m.get(chave);
    const data = o.data ?? '';
    m.set(chave, { produto: atual?.produto ?? produto, vezes: (atual?.vezes ?? 0) + 1, ultima: data > (atual?.ultima ?? '') ? data : (atual?.ultima ?? '') });
  }
  return [...m.values()].sort((a, b) => b.vezes - a.vezes || b.ultima.localeCompare(a.ultima) || a.produto.localeCompare(b.produto, 'pt')).slice(0, limite);
}

/** Registos mais recentes primeiro (no máximo `limite`). */
export function ultimosObservados(obs: readonly ObservadoEcra[], limite = 20): ObservadoEcra[] {
  return obs.filter(viva).sort((a, b) => String(b.data ?? '').localeCompare(String(a.data ?? ''))).slice(0, limite);
}
