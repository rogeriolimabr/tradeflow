// Parte de servidor do módulo Campo: sincronização offline o "dia de trabalho" do promotor e o relatório de execução.
import { criarSincronizacao } from './sincronizacao.js';
import { criarHoje } from './hoje.js';
import { criarRelatorio } from './relatorio.js';
import { criarEquipa } from './equipa.js';
import { criarLinks } from './links.ts';
import { criarPesquisaConsumidor } from './pesquisa-consumidor.ts';
import { criarQuizCampo } from './quiz.ts';
import { criarFolgasCampo } from './folgas.ts';
import { criarMeuDiaSupervisor } from './meu-dia.ts';

export function criarServidorCampo({ store, registros }) {
  return {
    nome: 'campo',
    servicos: { ...criarSincronizacao({ store, registros }), ...criarHoje({ registros }), ...criarRelatorio({ store, registros }), ...criarEquipa({ store, registros }), ...criarLinks({ store, registros }), ...criarPesquisaConsumidor({ registros }), ...criarQuizCampo({ store, registros }), ...criarFolgasCampo({ registros }), ...criarMeuDiaSupervisor({ registros }) },
  };
}
