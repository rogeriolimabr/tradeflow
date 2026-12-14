import { definirRecurso } from '../../../nucleo/definir.ts';

/**
 * Log de configuração (réplica de LogConfiguracaoCampo): trilho das alterações de configuração do campo. Só a gestão lê;
 * quem fez e quando vêm do servidor; nunca se altera nem se apaga.
 */
export const logConfiguracaoCampo = definirRecurso({
  nome: 'log_configuracao_campo',
  rotulo: 'Log de configuração',
  singular: 'Entrada do log',
  icone: 'lista',
  campoTitulo: 'resumo',
  ordemPadrao: '-data_hora',
  descricao: 'Quem alterou a configuração do campo, o quê e quando.',
  campos: [
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'texto', obrigatorio: true, max: 60, lista: true, filtro: true },
    { nome: 'alvo_tipo', rotulo: 'Tipo do alvo', tipo: 'texto', max: 60, lista: true },
    { nome: 'alvo_id', rotulo: 'Alvo (id)', tipo: 'texto', max: 80 },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo' },
    { nome: 'resumo', rotulo: 'Resumo', tipo: 'texto', obrigatorio: true, max: 300, lista: true, busca: true },
    { nome: 'antes_json', rotulo: 'Antes', tipo: 'textoLongo', max: 4000 },
    { nome: 'depois_json', rotulo: 'Depois', tipo: 'textoLongo', max: 4000 },
    { nome: 'usuario_id', rotulo: 'Utilizador (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'usuario_email', rotulo: 'Utilizador', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario, falhar }) {
      if (atual) { falhar(422, 'Uma entrada do log não se altera.'); return; }
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      fixar('resumo', String(final.resumo ?? '').trim());
      if (!final.resumo) { erros.resumo = 'Indique o resumo.'; return; }
      fixar('usuario_id', usuario.id ?? null); fixar('usuario_email', String(usuario.email ?? ''));
      fixar('data_hora', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'O log de configuração não se apaga.'); },
  },
});
