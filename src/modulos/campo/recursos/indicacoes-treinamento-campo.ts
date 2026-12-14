import { definirRecurso } from '../../../nucleo/definir.ts';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Indicação de treinamento (réplica de IndicacaoTreinamentoCampo): e-mail válido de quem recebe e título do treinamento
 * obrigatórios; quem indicou e a hora vêm do servidor. Quem recebe (pelo e-mail) marca-a como vista, uma só vez, e a hora é do
 * servidor; o resto nunca se altera. Cada pessoa vê as que recebeu e as que fez. Não se apaga.
 */
export const indicacoesTreinamentoCampo = definirRecurso({
  nome: 'indicacoes_treinamento_campo',
  rotulo: 'Indicações de treinamento',
  singular: 'Indicação de treinamento',
  icone: 'lista',
  campoTitulo: 'treinamento_titulo',
  ordemPadrao: '-data_hora',
  descricao: 'Treinamentos indicados a cada pessoa do campo.',
  campos: [
    { nome: 'email', rotulo: 'E-mail de quem recebe', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true, filtro: true },
    { nome: 'treinamento_id', rotulo: 'Treinamento (id)', tipo: 'texto', max: 80 },
    { nome: 'treinamento_titulo', rotulo: 'Treinamento', tipo: 'texto', obrigatorio: true, max: 300, lista: true },
    { nome: 'treinamento_link', rotulo: 'Ligação', tipo: 'texto', max: 300 },
    { nome: 'indicado_por_id', rotulo: 'Indicado por (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'indicado_por_nome', rotulo: 'Indicado por', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'indicado_por_funcao', rotulo: 'Função de quem indicou', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', max: 500 },
    { nome: 'visto', rotulo: 'Visto', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'visto_em', rotulo: 'Visto em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: (r, { usuario }) => !!usuario.id && (r.indicado_por_id === usuario.id || (!!usuario.email && String(r.email).toLowerCase() === String(usuario.email).toLowerCase())),
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario, falhar }) {
      const fixar = (k: string, v: string | boolean | null) => { valores[k] = v; final[k] = v; };
      if (!usuario.id) { falhar(401, 'Sessão necessária.'); return; }
      if (atual) {
        for (const k of ['email', 'treinamento_id', 'treinamento_titulo', 'treinamento_link', 'indicado_por_id', 'motivo']) {
          if (String(final[k] ?? '') !== String(atual[k] ?? '')) { falhar(422, 'Uma indicação enviada não se altera.'); return; }
        }
        if (atual.visto) { fixar('visto', true); fixar('visto_em', String(atual.visto_em ?? '')); return; }
        if (String(atual.email).toLowerCase() !== String(usuario.email ?? '').toLowerCase()) { falhar(403, 'Só quem recebe marca a indicação como vista.'); return; }
        if (final.visto) fixar('visto_em', new Date().toISOString()); else fixar('visto_em', null);
        return;
      }
      fixar('email', String(final.email ?? '').trim().toLowerCase());
      fixar('treinamento_titulo', String(final.treinamento_titulo ?? '').trim());
      if (!EMAIL.test(String(final.email))) erros.email = 'Indique um e-mail válido.';
      if (!final.treinamento_titulo) erros.treinamento_titulo = 'Indique o treinamento.';
      fixar('indicado_por_id', usuario.id); fixar('indicado_por_nome', String(usuario.nome ?? '')); fixar('indicado_por_funcao', String(usuario.papel ?? ''));
      fixar('visto', false); fixar('visto_em', null); fixar('data_hora', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma indicação não se apaga.'); },
  },
});
