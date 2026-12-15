// Tipo do serviço campo.perguntasConsumidor para as rotas (o servidor do Campo é, em parte, JavaScript).
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { PerguntaConsumidor } from '../pesquisa-extra.ts';
import type { PerguntaParaResponder } from '../quiz.ts';

export type ServicosCampoPesquisa = {
  perguntasConsumidor(usuario: Usuario, pedido: { acao_id?: string }): { perguntas: PerguntaConsumidor[] };
  diasFolgaColetivaEmpresa(usuario: Usuario): { dias: number[] };
  perguntasQuiz(usuario: Usuario, pedido: { treinamento_id?: string }): { perguntas: PerguntaParaResponder[] };
};

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    campo: ServicosCampoPesquisa;
  }
}
