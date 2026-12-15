// Perguntas do quiz de formação para quem o vai responder (#264): sem a resposta correta nem a explicação.
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { pode } from '../../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import { perguntasParaResponder, type PerguntaParaResponder } from '../quiz.ts';

type Servicos = {
  store: { todos(recurso: string): Registro[] };
  registros: { obterNoEscopo(u: Usuario, r: string, id: string): Registro };
};

export function criarQuizCampo({ store, registros }: Servicos) {
  function perguntasQuiz(usuario: Usuario, q: { treinamento_id?: string }): { perguntas: PerguntaParaResponder[] } {
    if (!pode(usuario, 'criar', 'tentativas_quiz_campo')) throw new ErroHttp(403, 'Sem permissão para fazer o quiz.');
    const id = String(q.treinamento_id ?? '').trim();
    if (!id) throw new ErroHttp(422, 'Indica o treinamento.');
    let trein: Registro;
    try { trein = registros.obterNoEscopo(usuario, 'treinamentos', id); } catch { throw new ErroHttp(404, 'Treinamento inexistente.'); }
    if (trein.status !== 'ATIVO') throw new ErroHttp(422, 'Este treinamento está inativo.');
    const linhas = store.todos('perguntas_quiz_campo').filter((r) => r.empresa_id === usuario.empresa_id);
    return { perguntas: perguntasParaResponder(linhas as unknown as Record<string, unknown>[], trein.id) }; // tipo-unknown: registo genérico, lido só pelos campos da regra
  }
  return { perguntasQuiz };
}
