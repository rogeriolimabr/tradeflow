import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Perguntas do consumidor da ação (banco ativo para CONSUMIDOR); vazio = o ecrã oculta o bloco. */
export const GET = rota((ctx) => ctx.servicos.campo.perguntasConsumidor(ctx.usuario, { acao_id: ctx.query.acao_id }));
