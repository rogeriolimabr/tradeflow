/** Regras puras do ecrã de Cupões (o servidor guarda o razão e calcula o saldo; isto só agrupa e resume para mostrar). */
import { saldoPromotora, type MovimentoCupao } from './cupoes.ts';

export type MovimentoEcra = MovimentoCupao & { promotora_nome?: string | null; loja_nome?: string | null; data?: string | null; hora?: string | null };

export const ROTULO_TIPO_CUPAO: Record<string, string> = {
  ENTREGA_PROMOTORA: 'Entrega à promotora', ENTREGA_CONSUMIDOR: 'Entrega ao consumidor', DEVOLUCAO: 'Devolução',
  PERDA: 'Perda', ANULACAO: 'Anulação', TRANSFERENCIA: 'Transferência', AJUSTE_CONTAGEM: 'Ajuste de contagem',
};

export type SaldoPessoa = { promotora_id: string; nome: string; saldo: number; movimentos: number };

/** Movimentos anulados (apontados por uma ANULACAO) não contam como movimentos ativos. */
export function idsAnulados(movimentos: readonly MovimentoEcra[]): Set<string> {
  return new Set(movimentos.filter((m) => m.tipo === 'ANULACAO' && m.anula_movimento_id).map((m) => m.anula_movimento_id as string));
}

/** Saldo de cada pessoa com movimentos (o mais alto primeiro; empate por nome). */
export function saldosPorPessoa(movimentos: readonly MovimentoEcra[]): SaldoPessoa[] {
  const por = new Map<string, { nome: string; n: number }>();
  for (const m of movimentos) {
    if (!m.promotora_id) continue;
    const x = por.get(m.promotora_id) ?? { nome: m.promotora_nome || m.promotora_id, n: 0 };
    x.n += 1; if (m.promotora_nome) x.nome = m.promotora_nome; por.set(m.promotora_id, x);
  }
  return [...por.entries()]
    .map(([promotora_id, x]) => ({ promotora_id, nome: x.nome, saldo: saldoPromotora([...movimentos], [promotora_id]), movimentos: x.n }))
    .sort((a, b) => b.saldo - a.saldo || a.nome.localeCompare(b.nome, 'pt'));
}

/** Resumo do topo: cupões em mãos (soma dos saldos positivos), pessoas com saldo negativo (a regularizar) e perdas ativas. */
export function resumoDeCupoes(movimentos: readonly MovimentoEcra[]): { emMaos: number; negativos: number; perdas: number } {
  const saldos = saldosPorPessoa(movimentos);
  const anulados = idsAnulados(movimentos);
  return {
    emMaos: saldos.reduce((s, p) => s + Math.max(0, p.saldo), 0),
    negativos: saldos.filter((p) => p.saldo < 0).length,
    perdas: movimentos.filter((m) => m.tipo === 'PERDA' && !anulados.has(m.id)).reduce((s, m) => s + (Number(m.quantidade) || 0), 0),
  };
}

/** Últimos movimentos, do mais recente para o mais antigo (dia+hora; sem data vão para o fim). */
export function ultimosMovimentos(movimentos: readonly MovimentoEcra[], limite = 20): MovimentoEcra[] {
  const chave = (m: MovimentoEcra) => `${m.data ?? ''} ${m.hora ?? ''}`;
  return [...movimentos].sort((a, b) => chave(b).localeCompare(chave(a))).slice(0, Math.max(0, limite));
}

export type ResumoLoja = { loja: string; nome: string; entregues: number; perdidos: number; devolvidos: number; movimentos: number };

/** Relatório por loja (RelatorioLojasCupons): cupões entregues ao consumidor, perdidos e devolvidos, sem os movimentos anulados nem as próprias anulações; mais entregas primeiro, empate por nome. */
export function resumoPorLoja(movimentos: readonly MovimentoEcra[]): ResumoLoja[] {
  const anulados = idsAnulados(movimentos);
  const por = new Map<string, ResumoLoja>();
  for (const m of movimentos) {
    if (m.tipo === 'ANULACAO' || anulados.has(m.id)) continue;
    const nomeLoja = (m.loja_nome ?? '').trim();
    const chave = nomeLoja.toLowerCase() || '—';
    const x = por.get(chave) ?? { loja: chave, nome: nomeLoja || '—', entregues: 0, perdidos: 0, devolvidos: 0, movimentos: 0 };
    const q = Number(m.quantidade) || 0;
    if (m.tipo === 'ENTREGA_CONSUMIDOR') x.entregues += q;
    else if (m.tipo === 'PERDA') x.perdidos += q;
    else if (m.tipo === 'DEVOLUCAO') x.devolvidos += q;
    x.movimentos += 1; por.set(chave, x);
  }
  return [...por.values()].sort((a, b) => b.entregues - a.entregues || a.nome.localeCompare(b.nome, 'pt'));
}

export type ResumoPromotora = { promotora_id: string; nome: string; recebidos: number; entregues: number; perdidos: number; devolvidos: number; saldo: number };

/** Relatório por promotora: cupões recebidos, entregues ao consumidor, perdidos e devolvidos (sem anulados nem anulações) e o saldo do razão; mais entregas primeiro, empate por nome. */
export function resumoPorPromotora(movimentos: readonly MovimentoEcra[]): ResumoPromotora[] {
  const anulados = idsAnulados(movimentos);
  const saldos = new Map(saldosPorPessoa(movimentos).map((s) => [s.promotora_id, s]));
  const por = new Map<string, ResumoPromotora>();
  for (const m of movimentos) {
    if (!m.promotora_id || m.tipo === 'ANULACAO' || anulados.has(m.id)) continue;
    const s = saldos.get(m.promotora_id);
    const x = por.get(m.promotora_id) ?? { promotora_id: m.promotora_id, nome: s?.nome ?? m.promotora_id, recebidos: 0, entregues: 0, perdidos: 0, devolvidos: 0, saldo: s?.saldo ?? 0 };
    const q = Number(m.quantidade) || 0;
    if (m.tipo === 'ENTREGA_PROMOTORA') x.recebidos += q;
    else if (m.tipo === 'ENTREGA_CONSUMIDOR') x.entregues += q;
    else if (m.tipo === 'PERDA') x.perdidos += q;
    else if (m.tipo === 'DEVOLUCAO') x.devolvidos += q;
    por.set(m.promotora_id, x);
  }
  return [...por.values()].sort((a, b) => b.entregues - a.entregues || a.nome.localeCompare(b.nome, 'pt'));
}
