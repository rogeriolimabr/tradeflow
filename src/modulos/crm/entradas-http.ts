import { z } from 'zod';

/** Corpo da importação de salões (T62d): textos limitados; a empresa só é lida para a administração. */
export const EntradaImportarSalao = z.object({
  empresa_id: z.string().max(60).optional(),
  nome: z.string().max(120).nullish(),
  telefone: z.string().max(60).nullish(),
  whatsapp: z.string().max(60).nullish(),
  endereco: z.string().max(300).nullish(),
  bairro: z.string().max(120).nullish(),
  instagram: z.string().max(100).nullish(),
  produtos: z.string().max(300).nullish(),
  potencial_comercial: z.string().max(300).nullish(),
  observacoes: z.string().max(2000).nullish(),
}).strict();
export type EntradaImportarSalao = z.infer<typeof EntradaImportarSalao>;
