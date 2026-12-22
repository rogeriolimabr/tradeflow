// Entradas HTTP do QUERO (D14): a forma do corpo é validada aqui; as regras de negócio ficam nos serviços (anulacao.ts, cancelamento-lote.ts, reconciliacao.ts).
import { z } from 'zod';

const textoCurto = z.string().trim().max(300);

export const EntradaVendaDireta = z.object({
  request_id: z.string().trim().max(120),
  empresa_id: z.string().trim().max(80).optional(),
  cliente_id: z.string().trim().max(80).optional(),
  recebedor: z.string().trim().max(120).optional(),
  itens: z.array(z.object({
    produto_id: z.string().trim().min(1).max(80),
    quantidade: z.number().positive(),
    preco_unitario_kz: z.number().int().min(0).optional(),
  })).min(1).max(200),
});

export const EntradaAnularPedido = z.object({
  pedido_id: z.string().trim().min(1).max(80),
  motivo: textoCurto.optional(),
  request_id: z.string().trim().max(120).optional(),
  prever: z.boolean().optional(),
});

export const EntradaCancelarLote = z.object({
  modo: z.enum(['prever', 'lote', 'selecao']).optional(),
  ambiente_teste: z.boolean().optional(),
  motivo: textoCurto.optional(),
  request_id: z.string().trim().max(120).optional(),
  pedido_ids: z.array(z.string().trim().min(1).max(80)).max(200).optional(),
  limite: z.number().int().min(1).max(20).optional(),
});

export const EntradaReconciliar = z.object({
  modo: z.enum(['prever', 'executar']).optional(),
  ambiente_teste: z.boolean().optional(),
  motivo: textoCurto.optional(),
  request_id: z.string().trim().max(120).optional(),
});

export const EntradaDevolucaoCliente = z.object({
  request_id: z.string().trim().min(6).max(50),
  empresa_id: z.string().trim().max(80).optional(),
  pedido_id: z.string().trim().min(1).max(80),
  motivo: textoCurto,
  recebedor_user_id: z.string().trim().min(1).max(80),
  itens: z.array(z.object({
    produto_id: z.string().trim().min(1).max(80),
    quantidade: z.number().positive(),
    condicao: z.enum(['CONFORME', 'DANIFICADA', 'NAO_CONFERIDA']).optional(),
  })).min(1).max(200),
});

export type CorpoVendaDireta = z.output<typeof EntradaVendaDireta>;
export type CorpoAnularPedido = z.output<typeof EntradaAnularPedido>;
export type CorpoCancelarLote = z.output<typeof EntradaCancelarLote>;
export type CorpoReconciliar = z.output<typeof EntradaReconciliar>;
export type CorpoDevolucaoCliente = z.output<typeof EntradaDevolucaoCliente>;
