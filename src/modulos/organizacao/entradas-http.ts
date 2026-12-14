import { z } from 'zod';

/** Corpo da candidatura por vídeo (T40n): só os dois ids; tudo o resto vem do servidor. */
export const EntradaCandidatarVideo = z.object({
  post_id: z.string().min(1).max(80),
  campanha_id: z.string().min(1).max(80),
}).strict();

/** Corpo da carteira do 1.º mês (T33f): só o cliente; o valor vem dos contratos ativos. */
export const EntradaPrimeiroMes = z.object({ cliente_id: z.string().min(1).max(80) }).strict();
