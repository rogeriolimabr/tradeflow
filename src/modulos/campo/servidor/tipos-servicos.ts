// Tipo do serviço campo.perguntasConsumidor para as rotas (o servidor do Campo é, em parte, JavaScript).
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { PerguntaConsumidor } from '../pesquisa-extra.ts';

export type ServicosCampoPesquisa = {
  perguntasConsumidor(usuario: Usuario, pedido: { acao_id?: string }): { perguntas: PerguntaConsumidor[] };
};

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    campo: ServicosCampoPesquisa;
  }
}
