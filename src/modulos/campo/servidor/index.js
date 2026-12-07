// Parte de servidor do módulo Campo: sincronização offline o "dia de trabalho" do promotor e o relatório de execução.
import { criarSincronizacao } from './sincronizacao.js';
import { criarHoje } from './hoje.js';
import { criarRelatorio } from './relatorio.js';
import { criarEquipa } from './equipa.js';

export function criarServidorCampo({ store, registros }) {
  return {
    nome: 'campo',
    servicos: { ...criarSincronizacao({ store, registros }), ...criarHoje({ registros }), ...criarRelatorio({ store, registros }), ...criarEquipa({ store, registros }) },
  };
}
