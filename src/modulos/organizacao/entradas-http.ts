import { z } from 'zod';

/** Corpo da candidatura por vídeo (T40n): só os dois ids; tudo o resto vem do servidor. */
export const EntradaCandidatarVideo = z.object({
  post_id: z.string().min(1).max(80),
  campanha_id: z.string().min(1).max(80),
}).strict();

/** Corpo da carteira do 1.º mês (T33f): só o cliente; o valor vem dos contratos ativos. */
export const EntradaPrimeiroMes = z.object({ cliente_id: z.string().min(1).max(80) }).strict();

/** Corpo do pedido de recarga pelo cliente (T33g): valor inteiro em Kz e comprovativo opcional; tipo, estado e carteira vêm do servidor. */
export const EntradaPedirRecarga = z.object({
  valor_kz: z.number().int().min(1).max(100000000000),
  comprovativo_url: z.string().min(1).max(300).optional(),
  cliente_id: z.string().min(1).max(80).optional(),
}).strict();
