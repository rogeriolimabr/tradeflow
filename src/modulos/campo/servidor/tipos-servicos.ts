// Tipo do serviço campo.perguntasConsumidor para as rotas (o servidor do Campo é, em parte, JavaScript).
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { PerguntaConsumidor } from '../pesquisa-extra.ts';
import type { PerguntaParaResponder } from '../quiz.ts';
import type { DiaAnteriorSupervisor, LinhaPainelSupervisao } from '../presenca-supervisor.ts';
import type { criarMeuDiaSupervisor } from './meu-dia.ts';

export type ServicosCampoPesquisa = {
  perguntasConsumidor(usuario: Usuario, pedido: { acao_id?: string }): { perguntas: PerguntaConsumidor[] };
  diasFolgaColetivaEmpresa(usuario: Usuario): { dias: number[] };
  meuDiaSupervisor(usuario: Usuario, consulta?: { data?: string }): ReturnType<ReturnType<typeof criarMeuDiaSupervisor>['meuDiaSupervisor']>;
  diasAnterioresSupervisor(usuario: Usuario): { dias: DiaAnteriorSupervisor[] };
  painelSupervisao(usuario: Usuario, consulta?: { supervisor_id?: string }): { data: string; supervisores: LinhaPainelSupervisao[] };
  perguntasQuiz(usuario: Usuario, pedido: { treinamento_id?: string }): { perguntas: PerguntaParaResponder[] };
};

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    campo: ServicosCampoPesquisa;
  }
}
