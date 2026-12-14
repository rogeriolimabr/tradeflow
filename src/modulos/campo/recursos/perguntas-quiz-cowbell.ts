import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { errosPerguntaCowbell } from '../quiz.ts';

/** Lê uma lista JSON de textos; qualquer outra forma ⇒ null. */
// tipo-unknown: valor bruto do formulário, validado dentro da função
function lerOpcoes(bruto: unknown): string[] | null {
  let v: unknown; // tipo-unknown: JSON do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  return Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : null;
}

/**
 * Perguntas do quiz de produtos Cowbell (réplica de PerguntaQuizCowbell): agrupadas em lotes de 5, 4 opções, resposta 0 a 3.
 * No Base44 a IA gera o lote; aqui a gestão cria-o (a geração por IA fica de fora). Só a gestão lê e escreve (a promotora nunca vê
 * a resposta correta). Desativa-se em vez de arquivar.
 */
export const perguntasQuizCowbell = definirRecurso({
  nome: 'perguntas_quiz_cowbell',
  rotulo: 'Perguntas do quiz Cowbell',
  singular: 'Pergunta do quiz Cowbell',
  icone: 'documento',
  campoTitulo: 'enunciado',
  ordemPadrao: 'ordem',
  descricao: 'Perguntas de produtos Cowbell, em lotes de 5.',
  campos: [
    { nome: 'lote_id', rotulo: 'Lote', tipo: 'texto', obrigatorio: true, max: 80, lista: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', min: 1, max: 5, padrao: 1, lista: true },
    { nome: 'produto', rotulo: 'Produto', tipo: 'texto', max: 60, lista: true },
    { nome: 'enunciado', rotulo: 'Pergunta', tipo: 'texto', obrigatorio: true, max: 800, lista: true, busca: true },
    { nome: 'opcoes_json', rotulo: 'Opções', tipo: 'textoLongo', obrigatorio: true, ajuda: 'Lista JSON com 4 textos.' },
    { nome: 'resposta_correta', rotulo: 'Posição da resposta correta (0 a 3)', tipo: 'inteiro', min: 0, max: 3, obrigatorio: true },
    { nome: 'explicacao', rotulo: 'Explicação', tipo: 'texto', max: 800 },
    { nome: 'ativa', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const opcoes = lerOpcoes(final.opcoes_json);
      Object.assign(erros, errosPerguntaCowbell({ enunciado: String(final.enunciado ?? ''), opcoes, respostaCorreta: Number(final.resposta_correta) }));
      if (!vazio(final.acao_id)) { try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; } }
      if (atual && final.lote_id !== atual.lote_id) erros.lote_id = 'Uma pergunta não muda de lote.';
      if (Object.keys(erros).length || !opcoes) return;
      const mesmaOrdem = servicos.store.todos('perguntas_quiz_cowbell').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.lote_id === final.lote_id && Number(r.ordem) === Number(final.ordem) && r.id !== atual?.id);
      if (mesmaOrdem) { erros.ordem = 'Já existe uma pergunta com esta ordem no lote.'; return; }
      const limpas = JSON.stringify(opcoes.map((x) => x.trim()));
      valores.opcoes_json = limpas; final.opcoes_json = limpas;
      valores.enunciado = String(final.enunciado).trim(); final.enunciado = valores.enunciado;
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pergunta não se arquiva; desative-a.'); },
  },
});
