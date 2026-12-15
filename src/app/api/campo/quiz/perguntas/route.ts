import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Perguntas ativas do quiz de um treinamento, sem a resposta correta (quem faz o quiz não lê perguntas_quiz_campo). */
export const GET = rota((ctx) => ctx.servicos.campo.perguntasQuiz(ctx.usuario, { treinamento_id: ctx.query.treinamento_id }));
