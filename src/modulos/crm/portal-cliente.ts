import { z } from 'zod';

/**
 * Acesso ao portal do cliente (réplica de olivePortalAccess.ts / portalOlive do Base44), só regras puras:
 * sem leitura de dados. O cliente só vê a própria conta, no ambiente da conta, nos módulos visíveis, e nunca custos nem margens.
 */

export const MODULOS_PORTAL = ['visao-geral', 'dashboard', 'lojas', 'visitas', 'stock', 'stock-armazem', 'pedidos', 'entregas', 'vendas', 'rotas', 'marketing', 'valor-distribuidor'] as const;
export const MODULOS_REVISAO = ['visao-geral', 'stock-armazem', 'vendas', 'rotas', 'marketing', 'valor-distribuidor'] as const;

const contaSchema = z.object({
  id: z.string().min(1),
  nome: z.string().nullish(),
  nif: z.string().nullish(),
  email: z.string().nullish(),
  telefone: z.string().nullish(),
  endereco: z.string().nullish(),
  status: z.string(),
  is_teste: z.boolean().optional(),
  ocultar_valores: z.boolean().optional(),
  modulos_visiveis: z.array(z.string()).nullish(),
});
const perfilSchema = z.object({ funcao: z.string(), conta_contratante_id: z.string().nullish(), is_teste: z.boolean().optional() });
const pedidoSchema = z.object({
  modo: z.string().optional(),
  preview: z.boolean().optional(),
  review: z.boolean().optional(),
  conta_id: z.string().optional(),
  is_teste: z.boolean().optional(),
});
export type ContaPortal = z.input<typeof contaSchema>;
export type PerfilPortal = z.input<typeof perfilSchema>;
export type PedidoPortal = z.input<typeof pedidoSchema>;

export type AcessoPortal =
  | { ok: true; contaId: string; preview: boolean; review: boolean; teste: boolean; modulos: string[]; configurados: string[] }
  | { ok: false; status: 403 | 404; motivo: string };

const nega = (motivo: string, status: 403 | 404 = 403): AcessoPortal => ({ ok: false, status, motivo });
const filtrarModulos = (m: string[] | null | undefined): string[] =>
  Array.isArray(m) ? m.filter((x) => (MODULOS_PORTAL as readonly string[]).includes(x)) : [...MODULOS_PORTAL];

/**
 * Admin (utilizador admin E perfil ADMIN) pode pré-visualizar qualquer conta; cliente só a sua (perfil CLIENTE) e nunca em modo
 * revisão. Conta inexistente = 404 (conta null). O ambiente do pedido, do perfil e da conta têm de coincidir.
 * Em revisão só valem os módulos de revisão; módulos fora da lista conhecida são ignorados.
 */
export function acessoPortal(utilizadorAdmin: boolean, perfilBruto: PerfilPortal, pedidoBruto: PedidoPortal, contaBruta: ContaPortal | null): AcessoPortal {
  const p = perfilSchema.parse(perfilBruto);
  const x = pedidoSchema.parse(pedidoBruto);
  const preview = x.modo === 'preview' || x.preview === true;
  if (preview && (!utilizadorAdmin || p.funcao !== 'ADMIN')) return nega('Pré-visualização reservada à administração');
  if (!preview && p.funcao !== 'CLIENTE') return nega('Portal exclusivo para contas contratantes');
  if (!preview && (x.review === true || (x.conta_id && x.conta_id !== p.conta_contratante_id))) return nega('Pedido fora da conta autorizada');
  const cid = preview ? x.conta_id : (p.conta_contratante_id ?? undefined);
  if (!cid) return nega('Conta contratante obrigatória');
  if (!contaBruta || contaBruta.id !== cid) return nega('Conta não encontrada', 404);
  const conta = contaSchema.parse(contaBruta);
  const teste = conta.is_teste === true;
  if (x.is_teste !== undefined && x.is_teste !== teste) return nega('O ambiente deve corresponder ao da conta');
  if (!preview && p.is_teste !== undefined && p.is_teste !== teste) return nega('Perfil e conta pertencem a ambientes diferentes');
  const configurados = filtrarModulos(conta.modulos_visiveis);
  const review = preview && x.review === true;
  return { ok: true, contaId: cid, preview, review, teste, modulos: review ? [...MODULOS_REVISAO] : configurados, configurados };
}

/** Conta inativa não dá dados; módulo desconhecido ou não visível para a conta também não. */
export function moduloPermitido(acesso: Extract<AcessoPortal, { ok: true }>, estadoConta: string, modulo: string): { ok: true } | { ok: false; status: 403; motivo: string } {
  if (estadoConta !== 'ATIVO') return { ok: false, status: 403, motivo: 'Conta inativa: dados indisponíveis' };
  if (!(MODULOS_PORTAL as readonly string[]).includes(modulo) || !acesso.modulos.includes(modulo)) return { ok: false, status: 403, motivo: 'Módulo não autorizado para esta conta' };
  return { ok: true };
}

/** Ficha da conta que o portal mostra: só campos públicos; custos, margens e notas internas sempre ocultos; sem ações nem exportação. */
export function contaVisivelPortal(acesso: Extract<AcessoPortal, { ok: true }>, contaBruta: ContaPortal) {
  const c = contaSchema.parse(contaBruta);
  return {
    id: c.id, nome: c.nome ?? undefined, nif: c.nif ?? undefined, email: c.email ?? undefined, telefone: c.telefone ?? undefined,
    endereco: c.endereco ?? undefined, status: c.status,
    is_teste: acesso.teste, ocultar_custos: true, ocultar_margens: true, ocultar_valores: c.ocultar_valores === true,
    notas_internas_ocultas: true, modulos_visiveis: acesso.configurados, permitir_acoes: false, permitir_exportar: false,
  };
}

/** Query do HTTP (só texto) → pedido do portal: `preview=true` e `review=true` viram booleanos; só chaves conhecidas passam. */
export function pedidoDoPortal(query: Record<string, string | undefined>): PedidoPortal & { modulo?: string } {
  const p: PedidoPortal & { modulo?: string } = {};
  if (query.modulo) p.modulo = query.modulo;
  if (query.modo) p.modo = query.modo;
  if (query.conta_id) p.conta_id = query.conta_id;
  if (query.preview === 'true') p.preview = true;
  if (query.review === 'true') p.review = true;
  return p;
}
