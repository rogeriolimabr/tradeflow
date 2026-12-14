import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { corrigirQuiz, lerRespostasQuiz } from '../quiz.ts';

/**
 * Tentativa de quiz (réplica de TentativaQuizCampo): a pessoa envia só as escolhas [{pergunta_id, escolha}]; o servidor corrige com as
 * perguntas ativas do treinamento (todas respondidas, sem repetidas), calcula acertos, nota e aprovação (≥ 70 %), numera a tentativa
 * por pessoa e treinamento e fixa nomes, dia e hora. Imutável e sem arquivar. Os pontos da tentativa ficam a 0 até ligar a T15.
 */
export const tentativasQuizCampo = definirRecurso({
  nome: 'tentativas_quiz_campo',
  rotulo: 'Tentativas de quiz',
  singular: 'Tentativa de quiz',
  icone: 'lista',
  campoTitulo: 'pessoa_nome',
  ordemPadrao: '-data_hora',
  descricao: 'Tentativas dos quizzes de formação do campo, corrigidas pelo servidor.',
  campos: [
    { nome: 'treinamento_id', rotulo: 'Treinamento', tipo: 'ref', ref: 'treinamentos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'treinamento_titulo', rotulo: 'Treinamento (título)', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true, busca: true },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', obrigatorio: true, ajuda: 'Lista JSON [{pergunta_id, escolha}].' },
    { nome: 'acertos', rotulo: 'Acertos', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'total', rotulo: 'Perguntas', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'score', rotulo: 'Nota (%)', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'aprovado', rotulo: 'Resultado', tipo: 'enum', opcoes: [op('SIM', 'Aprovado', 'verde'), op('NAO', 'Reprovado', 'vermelho')], somenteLeitura: true, lista: true, filtro: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos', tipo: 'inteiro', somenteLeitura: true, padrao: 0 },
    { nome: 'tentativa', rotulo: 'N.º da tentativa', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'quiz_versao', rotulo: 'Versão do quiz', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'dia', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Uma tentativa registada não se altera.'); return; }
      const err = fixarColaborador(ctx);
      if (err) { erros.colaborador_id = err; return; }
      let trein; let pessoa;
      try { trein = servicos.registros.obterNoEscopo(usuario, 'treinamentos', String(final.treinamento_id)); } catch { erros.treinamento_id = 'Treinamento inexistente.'; return; }
      if (trein.status !== 'ATIVO') { erros.treinamento_id = 'Este treinamento está inativo.'; return; }
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (!vazio(final.acao_id)) { try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; } }
      const respostas = lerRespostasQuiz(final.respostas_json);
      if (!respostas) { erros.respostas_json = 'As respostas têm de ser uma lista [{pergunta_id, escolha}].'; return; }
      const perguntas = servicos.store.todos('perguntas_quiz_campo')
        .filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.treinamento_id === trein.id && r.ativa)
        .map((r) => ({ id: String(r.id), resposta_correta: Number(r.resposta_correta), versao: Number(r.versao_quiz) || 1 }));
      const c = corrigirQuiz(perguntas, respostas);
      if ('erro' in c) { erros.respostas_json = c.erro; return; }
      const anteriores = servicos.store.todos('tentativas_quiz_campo').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.treinamento_id === trein.id && r.colaborador_id === pessoa.id).length;
      fixar('treinamento_titulo', String(trein.titulo ?? '')); fixar('pessoa_nome', String(pessoa.nome ?? ''));
      fixar('respostas_json', JSON.stringify(respostas));
      fixar('acertos', c.resultado.acertos); fixar('total', c.resultado.total); fixar('score', c.resultado.score);
      fixar('aprovado', c.resultado.aprovado ? 'SIM' : 'NAO'); fixar('pontos_ganhos', 0);
      fixar('tentativa', anteriores + 1); fixar('quiz_versao', c.resultado.quizVersao);
      fixar('dia', dataDeLuanda()); fixar('data_hora', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma tentativa registada não se arquiva.'); },
  },
});
