/** Regras puras do ecrã do portal do cliente (réplica de Portal.jsx): o servidor decide o acesso e o que se vê; isto só organiza o que veio. */
export type ModuloPortalEcra = { chave: string; rotulo: string; tem_dados: boolean };

const ROTULOS: Record<string, string> = {
  'visao-geral': 'Visão geral', dashboard: 'Painel', lojas: 'Lojas', visitas: 'Visitas', stock: 'Stock', 'stock-armazem': 'Stock do armazém',
  pedidos: 'Pedidos', entregas: 'Entregas', vendas: 'Vendas', rotas: 'Rotas', marketing: 'Marketing', 'valor-distribuidor': 'Valor do distribuidor',
};
/** Módulos com consulta já ligada no servidor (GET /api/crm/portal?modulo= ou /portal/marketing); os outros mostram só «em breve». */
const COM_DADOS = new Set(['lojas', 'pedidos', 'entregas', 'vendas', 'marketing']);

/** Separadores do portal pela ordem que o servidor devolveu (só os módulos visíveis da conta); desconhecidos ficam com a chave como nome. */
export function modulosDoPortal(modulos: readonly string[]): ModuloPortalEcra[] {
  const vistos = new Set<string>();
  const saida: ModuloPortalEcra[] = [];
  for (const chave of modulos) {
    if (!chave || vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push({ chave, rotulo: ROTULOS[chave] ?? chave, tem_dados: COM_DADOS.has(chave) });
  }
  return saida;
}

/** O módulo aberto: o pedido se estiver visível, senão o primeiro visível, senão nenhum. */
export function moduloAtivo(modulos: readonly ModuloPortalEcra[], pedido: string | null): string | null {
  return modulos.find((m) => m.chave === pedido)?.chave ?? modulos[0]?.chave ?? null;
}

/** Contagem por estado, pela ordem em que cada estado aparece; sem estado conta como «Sem estado». */
export function contarPorEstado(linhas: ReadonlyArray<{ status?: string | null }>): Array<{ estado: string; total: number }> {
  const mapa = new Map<string, number>();
  for (const l of linhas) {
    const e = String(l.status ?? '').trim() || 'Sem estado';
    mapa.set(e, (mapa.get(e) ?? 0) + 1);
  }
  return [...mapa].map(([estado, total]) => ({ estado, total }));
}

/** Cabeçalho da conta: nome, situação e se é pré-visualização da administração ou conta de teste. */
export function resumoConta(conta: { nome?: string | null; status?: string | null; is_teste?: boolean } | null, preview: boolean): { titulo: string; avisos: string[] } {
  const avisos: string[] = [];
  if (preview) avisos.push('Pré-visualização da administração');
  if (conta?.is_teste) avisos.push('Conta de teste');
  if (conta?.status && conta.status !== 'ATIVA') avisos.push(`Conta ${String(conta.status).toLowerCase()}`);
  return { titulo: String(conta?.nome ?? '').trim() || 'Portal do cliente', avisos };
}
