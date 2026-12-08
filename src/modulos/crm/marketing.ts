import { z } from 'zod';

/**
 * Marketing, campanhas e influenciadores (réplica de marketingOlive do Base44), só regras puras:
 * acesso, ambiente (teste/real), âmbito por conta contratante e validação de campanha/publicação.
 */

export const CANAIS_PUBLICACAO_PADRAO = 'INSTAGRAM_FEED';

const perfilSchema = z.object({ funcao: z.string(), is_teste: z.boolean().optional(), conta_contratante_id: z.string().nullish() });
const pedidoSchema = z.object({ is_teste: z.boolean().optional(), conta_contratante_id: z.string().optional() });
const ligadoSchema = z.object({ id: z.string().min(1), is_teste: z.boolean().optional(), conta_contratante_id: z.string().nullish() });
export type PerfilMarketing = z.input<typeof perfilSchema>;
export type PedidoMarketing = z.input<typeof pedidoSchema>;
export type Ligado = z.input<typeof ligadoSchema>;

export type Contexto = { ok: true; teste: boolean; contaId: string } | { ok: false; status: 400 | 403 | 404; motivo: string };
const nega = (status: 400 | 403 | 404, motivo: string): { ok: false; status: 400 | 403 | 404; motivo: string } => ({ ok: false, status, motivo });

/** Só Admin e Marketing (ou permissão explícita de marketing no perfil). */
export function podeMarketing(funcao: string, permissaoExplicita = false): boolean {
  return funcao === 'ADMIN' || funcao === 'MARKETING' || permissaoExplicita;
}

/**
 * Ambiente pelo perfil, não pelo pedido: não-admin fica no seu ambiente. Em teste, a conta pedida só vale
 * dentro do âmbito do perfil (admin pode qualquer uma) e tem de ser conta de teste (contaPedida; null = não existe).
 */
export function contextoMarketing(perfilBruto: PerfilMarketing, pedidoBruto: PedidoMarketing, contaPedida: { id: string; is_teste?: boolean } | null = null): Contexto {
  const p = perfilSchema.parse(perfilBruto);
  const x = pedidoSchema.parse(pedidoBruto);
  const admin = p.funcao === 'ADMIN';
  const teste = admin ? x.is_teste === true : p.is_teste === true;
  if (!admin && (x.is_teste === true) !== (p.is_teste === true)) return nega(403, `Só pode gerir marketing no seu ambiente (${p.is_teste ? 'teste' : 'real'})`);
  let contaId = p.conta_contratante_id ?? '';
  if (teste && x.conta_contratante_id) {
    if (!admin && x.conta_contratante_id !== contaId) return nega(403, 'Empresa fora do âmbito autorizado');
    if (contaPedida?.is_teste !== true) return nega(403, 'Empresa de teste obrigatória');
    contaId = contaPedida.id;
  }
  return { ok: true, teste, contaId };
}

/** Registo ligado (campanha/influencer): mesmo ambiente e, havendo conta, a mesma conta. */
export function verificarLigado(ctx: { teste: boolean; contaId: string }, bruto: Ligado | null, rotulo: string): { ok: true } | { ok: false; status: 400 | 403 | 404; motivo: string } {
  if (!bruto) return nega(404, `${rotulo} não encontrado`);
  const r = ligadoSchema.parse(bruto);
  if ((r.is_teste === true) !== ctx.teste) return nega(400, `${rotulo} pertence a outro ambiente (teste/real)`);
  if (ctx.contaId && (r.conta_contratante_id ?? '') !== ctx.contaId) return nega(403, `${rotulo} fora da conta contratante`);
  return { ok: true };
}

const inteiroKz = z.coerce.number().finite().transform((n) => Math.round(n));

export const influencerSchema = z.object({
  nome: z.string().trim().min(1, 'Nome obrigatório'),
  contacto: z.string().default(''),
  email: z.string().default(''),
  canais: z.array(z.string()).default([]),
  fee_acordado: inteiroKz.default(0),
  status: z.string().default('ATIVO'),
});
export const campanhaSchema = z.object({
  nome: z.string().trim().min(1, 'Nome obrigatório'),
  orcamento_previsto: inteiroKz.default(0),
  influencer_ids: z.array(z.string()).default([]),
  status: z.string().default('RASCUNHO'),
});
export const publicacaoSchema = z.object({
  campanha_id: z.string().min(1, 'Campanha obrigatória'),
  influencer_id: z.string().default(''),
  canal: z.string().default(CANAIS_PUBLICACAO_PADRAO),
  status: z.string().default('PLANEADA'),
});

/** Campanha nova nasce com orçamento executado 0; publicação nova nasce não aprovada. */
export const valoresIniciais = { campanha: { orcamento_executado: 0 }, publicacao: { aprovada: false } } as const;

/** Influencers da campanha: todos do mesmo ambiente e conta (sem duplicados irrelevantes). */
export function validarInfluencers(ctx: { teste: boolean; contaId: string }, ids: string[], existentes: Ligado[]): { ok: true } | { ok: false; status: 400 | 403 | 404; motivo: string } {
  for (const id of ids) {
    const r = verificarLigado(ctx, existentes.find((e) => e.id === id) ?? null, 'Influencer');
    if (!r.ok) return r;
  }
  return { ok: true };
}

/** Publicação e campanha têm de ser da mesma empresa (mesmaEmpresa do Base44). */
export function mesmaEmpresa(a: { conta_contratante_id?: string | null }, b: { conta_contratante_id?: string | null }): boolean {
  return (a.conta_contratante_id ?? '') === (b.conta_contratante_id ?? '');
}
