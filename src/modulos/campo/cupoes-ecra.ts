/** Regras puras do ecrã de Cupões (o servidor guarda o razão e calcula o saldo; isto só agrupa e resume para mostrar). */
import { parseNumerosCupoes, saldoPromotora, type MovimentoCupao } from './cupoes.ts';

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

export type LacunasPromotora = { promotora_id: string; nome: string; semSerie: boolean; entregues: number; consumidos: number; emFalta: number; primeirosEmFalta: number[]; truncado: boolean };

// tipo-unknown: o número do cupão vem do razão como texto ou número
const paraInteiro = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = parseInt(String(v).replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? n : null;
};

/** Auditoria de vouchers (AuditoriaVouchers): por promotora, os números das séries recebidas que não constam nas entregas ao consumidor (anulados fora). Sem série numérica não há contagem (`semSerie`). Faixas acima de `maxFaixa` números não se percorrem (`truncado`). Mais lacunas primeiro, empate por nome. */
export function lacunasPorPromotora(movimentos: readonly MovimentoEcra[], opcoes: { amostra?: number; maxFaixa?: number } = {}): LacunasPromotora[] {
  const amostra = opcoes.amostra ?? 20;
  const maxFaixa = opcoes.maxFaixa ?? 100000;
  const anulados = idsAnulados(movimentos);
  const por = new Map<string, { nome: string; series: Array<[number, number]>; entregas: number; consumidos: Set<number> }>();
  for (const m of movimentos) {
    if (!m.promotora_id || m.tipo === 'ANULACAO' || anulados.has(m.id)) continue;
    const x = por.get(m.promotora_id) ?? { nome: m.promotora_nome || m.promotora_id, series: [], entregas: 0, consumidos: new Set<number>() };
    if (m.promotora_nome) x.nome = m.promotora_nome;
    if (m.tipo === 'ENTREGA_PROMOTORA') {
      x.entregas += Number(m.quantidade) || 0;
      const ini = paraInteiro(m.serie_inicial); const fim = paraInteiro(m.serie_final);
      if (ini != null && fim != null && fim >= ini) x.series.push([ini, fim]);
    } else if (m.tipo === 'ENTREGA_CONSUMIDOR') {
      for (const t of parseNumerosCupoes(m.cupao_numero)) { const n = paraInteiro(t); if (n != null) x.consumidos.add(n); }
    }
    por.set(m.promotora_id, x);
  }
  const saida: LacunasPromotora[] = [];
  for (const [promotora_id, x] of por) {
    const semSerie = x.series.length === 0;
    const faltam = new Set<number>(); let truncado = false;
    for (const [ini, fim] of x.series) {
      if (fim - ini + 1 > maxFaixa) { truncado = true; continue; }
      for (let n = ini; n <= fim; n++) if (!x.consumidos.has(n)) faltam.add(n);
    }
    const emFalta = faltam.size;
    const em = [...faltam].sort((a, b) => a - b).slice(0, amostra);
    saida.push({ promotora_id, nome: x.nome, semSerie, entregues: x.entregas, consumidos: x.consumidos.size, emFalta, primeirosEmFalta: em, truncado });
  }
  return saida.sort((a, b) => b.emFalta - a.emFalta || a.nome.localeCompare(b.nome, 'pt'));
}

export type ResumoDia = { data: string; entregues: number; recebidos: number; perdidos: number; devolvidos: number };

/** Movimento diário (RelatorioCupoes: evolução e movimento por dia): cupões entregues ao consumidor, recebidos pelas promotoras, perdidos e devolvidos por dia, sem anulados nem anulações; dia mais recente primeiro; sem data fica de fora. */
export function resumoPorDia(movimentos: readonly MovimentoEcra[]): ResumoDia[] {
  const anulados = idsAnulados(movimentos);
  const por = new Map<string, ResumoDia>();
  for (const m of movimentos) {
    const data = (m.data ?? '').trim();
    if (!data || m.tipo === 'ANULACAO' || anulados.has(m.id)) continue;
    const x = por.get(data) ?? { data, entregues: 0, recebidos: 0, perdidos: 0, devolvidos: 0 };
    const q = Number(m.quantidade) || 0;
    if (m.tipo === 'ENTREGA_CONSUMIDOR') x.entregues += q;
    else if (m.tipo === 'ENTREGA_PROMOTORA') x.recebidos += q;
    else if (m.tipo === 'PERDA') x.perdidos += q;
    else if (m.tipo === 'DEVOLUCAO') x.devolvidos += q;
    por.set(data, x);
  }
  return [...por.values()].sort((a, b) => b.data.localeCompare(a.data));
}

export type FiltroCupoes = { de?: string; ate?: string; loja?: string };

/** Lojas com movimentos (sem repetir, ordem alfabética) para o filtro do relatório. */
export function lojasDosMovimentos(movimentos: readonly MovimentoEcra[]): string[] {
  const nomes = new Map<string, string>();
  for (const m of movimentos) { const n = (m.loja_nome ?? '').trim(); if (n && !nomes.has(n.toLowerCase())) nomes.set(n.toLowerCase(), n); }
  return [...nomes.values()].sort((a, b) => a.localeCompare(b, 'pt'));
}

/** Filtro de período (datas AAAA-MM-DD inclusivas) e loja do relatório. Movimento sem data sai quando há período. Uma anulação só fica se o movimento que anula também ficar, para não reaparecer como ativo. */
export function filtrarMovimentos(movimentos: readonly MovimentoEcra[], f: FiltroCupoes): MovimentoEcra[] {
  const loja = (f.loja ?? '').trim().toLowerCase();
  const de = (f.de ?? '').trim(); const ate = (f.ate ?? '').trim();
  const passa = (m: MovimentoEcra) => {
    if (loja && (m.loja_nome ?? '').trim().toLowerCase() !== loja) return false;
    const d = (m.data ?? '').trim();
    if ((de || ate) && !d) return false;
    return !(de && d < de) && !(ate && d > ate);
  };
  const ficam = movimentos.filter((m) => m.tipo !== 'ANULACAO' && passa(m));
  const ids = new Set(ficam.map((m) => m.id));
  const anulacoes = movimentos.filter((m) => m.tipo === 'ANULACAO' && m.anula_movimento_id && ids.has(m.anula_movimento_id));
  return movimentos.filter((m) => ficam.includes(m) || anulacoes.includes(m));
}

// Célula de CSV: aspas duplicadas e texto que começa por = + - @ ganha apóstrofo para o Excel não o tratar como fórmula.
const celulaCsv = (v: string | number): string => {
  const t = String(v);
  const seguro = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

/** Relatório de cupões em CSV (separador «;» como o Excel em português; BOM para os acentos): uma linha por dia e por loja dos movimentos recebidos (use o resultado de `filtrarMovimentos`); anulados fora. */
export function relatorioCupoesCsv(movimentos: readonly MovimentoEcra[]): string {
  const linhas: Array<Array<string | number>> = [['Tipo', 'Nome', 'Entregues ao consumidor', 'Recebidos', 'Perdidos', 'Devolvidos']];
  for (const d of resumoPorDia(movimentos)) linhas.push(['Dia', d.data, d.entregues, d.recebidos, d.perdidos, d.devolvidos]);
  for (const l of resumoPorLoja(movimentos)) linhas.push(['Loja', l.nome, l.entregues, '', l.perdidos, l.devolvidos]);
  return '\uFEFF' + linhas.map((l) => l.map(celulaCsv).join(';')).join('\r\n') + '\r\n';
}
