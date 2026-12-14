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

/** Levantamento opcional da abordagem (T57j): só o que o cliente declara; autor, hora, cliente e origem vêm do servidor. */
export const EntradaLevantamentoAbordagem = z.object({
  tipo_estabelecimento: z.string().max(80).nullish(),
  responsavel: z.string().max(120).nullish(),
  responsavel_funcao: z.string().max(80).nullish(),
  telefone: z.string().max(60).nullish(),
  whatsapp: z.string().max(60).nullish(),
  provincia: z.string().max(80).nullish(),
  municipio: z.string().max(80).nullish(),
  bairro: z.string().max(120).nullish(),
  endereco_referencia: z.string().max(300).nullish(),
  status_comercial: z.enum(['PROSPECT', 'EM_NEGOCIACAO', 'ATIVO', 'INATIVO']).optional(),
  origens_json: z.string().max(8000).nullish(),
  observacoes: z.string().max(2000).nullish(),
}).strict();

/** Corpo da abordagem em rota (T57g): estabelecimento a abordar ou cliente a reutilizar; resultado e próxima ação ficam na paragem. */
export const EntradaAbordarRota = z.object({
  rota_id: z.string().min(1).max(60),
  request_id: z.string().min(1).max(80),
  nome: z.string().min(2).max(120),
  telefone: z.string().max(60).nullish(),
  whatsapp: z.string().max(60).nullish(),
  endereco: z.string().max(300).nullish(),
  provincia: z.string().max(40).nullish(),
  municipio: z.string().max(60).nullish(),
  bairro: z.string().max(60).nullish(),
  endereco_referencia: z.string().max(200).nullish(),
  instagram: z.string().max(60).nullish(),
  observacoes: z.string().max(2000).nullish(),
  reusar_cliente_id: z.string().max(60).nullish(),
  forcar_novo: z.boolean().optional(),
  objetivo: z.string().max(500).nullish(),
  resultado: z.string().max(2000).nullish(),
  proxima_acao: z.string().max(500).nullish(),
  levantamento: EntradaLevantamentoAbordagem.optional(),
}).strict();
export type EntradaAbordarRota = z.infer<typeof EntradaAbordarRota>;

/** Corpo de iniciar rota (T57i): a localização é opcional, mas latitude e longitude vêm juntas; precisão em metros. */
export const EntradaIniciarRota = z.object({
  rota_id: z.string().min(1).max(60),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  precisao: z.number().min(0).max(100000).nullish(),
}).strict();
export type EntradaIniciarRota = z.infer<typeof EntradaIniciarRota>;
