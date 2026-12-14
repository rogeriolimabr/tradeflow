import { z } from 'zod';

/** Candidatura por vídeo: a campanha e o post da rede social. */
export const EntradaCandidatarVideo = z.object({
  campanha_id: z.string().trim().min(1).max(80),
  post_id: z.string().trim().min(1).max(80),
});
