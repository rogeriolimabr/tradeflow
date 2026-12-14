import { definirRecurso } from '../../../nucleo/definir.ts';
import { errosPergunta } from '../quiz.ts';

/** Lê uma lista JSON de textos; qualquer outra forma ⇒ null. */
// tipo-unknown: valor bruto do formulário, validado dentro da função
function lerOpcoes(bruto: unknown): string[] | null {
  let v: unknown; // tipo-unknown: JSON do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; } // tipo-unknown: JSON vindo do cliente, validado a seguir
  return Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : null;
}

/**
 * Perguntas do quiz de um treinamento (réplica de PerguntaQuizCampo): só a gestão as vê e escreve (a promotora nunca lê a resposta
 * correta; a correção é do servidor). 2 a 6 opções distintas, resposta correta = posição da opção; cada alteração sobe a versão do quiz.
 * Desativa-se em vez de arquivar, para o histórico das tentativas continuar a bater.
 */
export const perguntasQuizCampo = definirRecurso({
  nome: 'perguntas_quiz_campo',
  rotulo: 'Perguntas dos quizzes',
  singular: 'Pergunta do quiz',
  icone: 'documento',
  campoTitulo: 'enunciado',
  ordemPadrao: 'ordem',
  descricao: 'Perguntas de escolha múltipla de cada treinamento do campo.',
  campos: [
    { nome: 'treinamento_id', rotulo: 'Treinamento', tipo: 'ref', ref: 'treinamentos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', min: 1, max: 100, padrao: 1, lista: true },
    { nome: 'enunciado', rotulo: 'Pergunta', tipo: 'texto', obrigatorio: true, max: 500, lista: true, busca: true },
    { nome: 'opcoes_json', rotulo: 'Opções', tipo: 'textoLongo', obrigatorio: true, ajuda: 'Lista JSON de textos, de 2 a 6.' },
    { nome: 'resposta_correta', rotulo: 'Posição da resposta correta (começa em 0)', tipo: 'inteiro', min: 0, max: 5, obrigatorio: true },
    { nome: 'explicacao', rotulo: 'Explicação', tipo: 'texto', max: 1000 },
    { nome: 'ativa', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'versao_quiz', rotulo: 'Versão do quiz', tipo: 'inteiro', somenteLeitura: true, padrao: 1 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const opcoes = lerOpcoes(final.opcoes_json);
      Object.assign(erros, errosPergunta({ enunciado: String(final.enunciado ?? ''), opcoes, respostaCorreta: Number(final.resposta_correta) }));
      try { servicos.registros.obterNoEscopo(usuario, 'treinamentos', String(final.treinamento_id)); } catch { erros.treinamento_id = 'Treinamento inexistente.'; }
      if (atual && final.treinamento_id !== atual.treinamento_id) erros.treinamento_id = 'Uma pergunta não muda de treinamento.';
      if (Object.keys(erros).length || !opcoes) return;
      const limpas = JSON.stringify(opcoes.map((x) => x.trim()));
      valores.opcoes_json = limpas; final.opcoes_json = limpas;
      valores.enunciado = String(final.enunciado).trim(); final.enunciado = valores.enunciado;
      const versao = (atual ? Number(atual.versao_quiz) || 1 : servicos.store.todos('perguntas_quiz_campo').filter((r) => r.empresa_id === usuario.empresa_id && r.treinamento_id === final.treinamento_id).reduce((m, r) => Math.max(m, Number(r.versao_quiz) || 1), 0) || 1) + (atual ? 1 : 0);
      valores.versao_quiz = versao; final.versao_quiz = versao;
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pergunta não se arquiva; desative-a.'); },
  },
});
