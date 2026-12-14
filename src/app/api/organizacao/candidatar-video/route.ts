import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaCandidatarVideo } from '@/modulos/organizacao/entradas-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Candidatura por vídeo (campanhasCandidatarVideo): o post da rede social vira participação RECEBIDA; travas no serviço. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.organizacao.candidatarVideo(ctx.usuario, await corpoValidado(ctx, EntradaCandidatarVideo));
  ctx.status = 201;
  return r;
});
