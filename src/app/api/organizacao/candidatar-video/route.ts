import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaCandidatarVideo } from '@/modulos/organizacao/entradas-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Candidatura por vídeo (campanhasCandidatarVideo): o post é da própria pessoa, com vídeo e tag, ponto e visita fechada hoje; cria a participação RECEBIDA. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.organizacao.candidatarVideo(ctx.usuario, await corpoValidado(ctx, EntradaCandidatarVideo));
  ctx.status = 201;
  return r;
});
