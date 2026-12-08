import { z } from 'zod';

/**
 * Metas comerciais (réplica de metasOlive e da entidade MetaComercial do Base44), só regras puras:
 * quem apura, mês (Luanda), âmbito do vendedor, ambiente teste/real, apuramento por eventos datados e cumprimento.
 */

export class ErroMeta extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

const PERFIS_APURAR = ['ADMIN', 'GESTOR', 'SUPERVISOR', 'FINANCEIRO', 'MARKETING', 'VENDEDOR'] as const;
export const ESTADOS_META = ['RASCUNHO', 'ATIVA', 'ENCERRADA'] as const;
const PERIODO = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Mês civil em hora de Luanda (UTC+1, sem horário de verão) de um instante ISO. */
export function mesLuanda(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new ErroMeta('Data inválida', 400);
  return new Date(t + 3600_000).toISOString().slice(0, 7);
}

/** Só estes perfis apuram metas; vendedor só vê as suas; os outros podem filtrar por vendedor. */
export function alvoDoApuramento(funcao: string, meuId: string, pedido: string | undefined): string {
  if (!(PERFIS_APURAR as readonly string[]).includes(funcao)) throw new ErroMeta('Sem permissão para apurar metas', 403);
  return funcao === 'VENDEDOR' ? meuId : (pedido ?? '');
}

export function validarMes(mes: string | undefined, agora: string): string {
  const m = mes ?? mesLuanda(agora);
  if (!PERIODO.test(m)) throw new ErroMeta('Mês inválido (use AAAA-MM)', 400);
  return m;
}

const metaEntrada = z.object({
  user_id: z.string().trim().min(1, 'Responsável obrigatório'),
  periodo: z.string().regex(PERIODO, 'Período inválido (AAAA-MM)'),
  tipo: z.string().trim().min(1, 'Tipo obrigatório'),
  valor_meta: z.coerce.number().finite().min(0, 'Meta não pode ser negativa').default(0).transform((n) => Math.round(n)),
  unidade: z.string().default(''),
  status: z.enum(ESTADOS_META).default('RASCUNHO'),
});

/** Só o administrador cria ou altera metas; o ambiente fixa-se na criação a partir do responsável. */
// tipo-unknown: entrada bruta, validada com Zod
export function criarMeta(funcao: string, bruto: unknown, responsavelEhTeste: boolean) {
  if (funcao !== 'ADMIN') throw new ErroMeta('Só o administrador gere metas', 403);
  const r = metaEntrada.safeParse(bruto);
  if (!r.success) throw new ErroMeta(r.error.issues[0]?.message ?? 'Meta inválida', 400);
  return { ...r.data, is_teste: responsavelEhTeste };
}

export interface EventoMeta { tipo: 'RECONHECIMENTO' | 'DEVOLUCAO_RECEBIDA' | 'CANCELAMENTO_VENDA'; valor: number; data_hora: string; vendedor_id: string; is_teste?: boolean }
export interface MetaRegisto { id: string; user_id: string; periodo: string; tipo: string; valor_meta: number; unidade?: string; status: string; is_teste?: boolean }

export interface ApuramentoVendedor {
  user_id: string;
  eventos: number;
  reconhecido: number;
  devolucoes: number;
  cancelamentos: number;
  resultado: number;
  meta: { id: string; tipo: string; unidade: string; valor_meta: number } | null;
  cumprimento_percent: number | null;
}

/**
 * Cada evento conta uma só vez, no mês (Luanda) em que ocorreu, e só no ambiente da consulta; devoluções e
 * cancelamentos já vêm com sinal negativo e entram no mês da sua data, nunca reescrevem meses anteriores.
 * Só metas ATIVAS do mesmo ambiente e período; cumprimento só com meta > 0.
 */
export function apurarMetas(eventos: EventoMeta[], metas: MetaRegisto[], mes: string, teste: boolean, alvo: string): { vendedores: ApuramentoVendedor[]; total: number } {
  const mapa = new Map<string, ApuramentoVendedor>();
  const ativas = new Map<string, MetaRegisto>();
  for (const m of metas) if (m.status === 'ATIVA' && m.periodo === mes && (m.is_teste === true) === teste) ativas.set(m.user_id, m);
  for (const e of eventos) {
    if ((e.is_teste === true) !== teste || mesLuanda(e.data_hora) !== mes) continue;
    if (alvo && e.vendedor_id !== alvo) continue;
    const a = mapa.get(e.vendedor_id) ?? { user_id: e.vendedor_id, eventos: 0, reconhecido: 0, devolucoes: 0, cancelamentos: 0, resultado: 0, meta: null, cumprimento_percent: null };
    a.eventos += 1;
    if (e.tipo === 'RECONHECIMENTO') a.reconhecido += e.valor;
    else if (e.tipo === 'DEVOLUCAO_RECEBIDA') a.devolucoes += e.valor;
    else a.cancelamentos += e.valor;
    a.resultado += e.valor;
    mapa.set(e.vendedor_id, a);
  }
  const vendedores = [...mapa.values()].map((a) => {
    const m = ativas.get(a.user_id);
    const cumprimento = m && m.valor_meta > 0 ? Math.round((a.resultado / m.valor_meta) * 10000) / 100 : null;
    return { ...a, meta: m ? { id: m.id, tipo: m.tipo, unidade: m.unidade ?? '', valor_meta: m.valor_meta } : null, cumprimento_percent: cumprimento };
  }).sort((x, y) => y.resultado - x.resultado);
  return { vendedores, total: vendedores.reduce((s, v) => s + v.resultado, 0) };
}
