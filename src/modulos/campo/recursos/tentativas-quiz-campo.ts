import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { corrigirQuiz, lerRespostasQuiz, pontosQuizTreinamento } from '../quiz.ts';
import { regraDaAcao } from '../regras-pontuacao.ts';

/**
 * Tentativa de quiz (réplica de TentativaQuizCampo): a pessoa envia só as escolhas [{pergunta_id, escolha}]; o servidor corrige com as
 * perguntas ativas do treinamento (todas respondidas, sem repetidas), calcula acertos, nota e aprovação (≥ 70 %), numera a tentativa
 * por pessoa e treinamento e fixa nomes, dia e hora. Imutável e sem arquivar. Na 1.ª aprovação da pessoa no treinamento, os pontos vêm da regra de pontuação (`pontos_quiz_max`, ação > empresa, limitado a 20 do treinamento) e lançam TREINAMENTO_APROVADO no ranking (idempotente por tentativa; ação com pontuação desligada não pontua).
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
      const anterioresTodas = servicos.store.todos('tentativas_quiz_campo').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.treinamento_id === trein.id && r.colaborador_id === pessoa.id);
      const anteriores = anterioresTodas.length;
      const acaoPont = vazio(final.acao_id) ? undefined : servicos.store.todos('acoes_campo').find((a) => a.id === final.acao_id);
      const semPontuacao = !!acaoPont && (acaoPont.pontuacao_ativa === false || acaoPont.pontuacao_ativa === 0);
      const pontosMax = regraDaAcao(servicos.store.todos('regras_pontuacao_campo').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id), vazio(final.acao_id) ? '' : String(final.acao_id)).pontos_quiz_max;
      fixar('treinamento_titulo', String(trein.titulo ?? '')); fixar('pessoa_nome', String(pessoa.nome ?? ''));
      fixar('respostas_json', JSON.stringify(respostas));
      fixar('acertos', c.resultado.acertos); fixar('total', c.resultado.total); fixar('score', c.resultado.score);
      fixar('aprovado', c.resultado.aprovado ? 'SIM' : 'NAO'); fixar('pontos_ganhos', semPontuacao ? 0 : pontosQuizTreinamento(c.resultado.aprovado, anterioresTodas.some((r) => r.aprovado === 'SIM'), c.resultado.score, pontosMax));
      fixar('tentativa', anteriores + 1); fixar('quiz_versao', c.resultado.quizVersao);
      fixar('dia', dataDeLuanda()); fixar('data_hora', new Date().toISOString());
    },
    // Aprovação com pontos → evento no ranking (idempotente por tentativa; o ranking é auxiliar e nunca impede a tentativa).
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      const pontos = Number(registro.pontos_ganhos ?? 0);
      if (!(pontos > 0) || vazio(registro.colaborador_id)) return;
      try {
        servicos.registros.criar(usuario, 'eventos_performance_campo', { tipo: 'TREINAMENTO_APROVADO', pontos, motivo: `Treinamento ${String(registro.treinamento_titulo ?? '')} aprovado com ${String(registro.score ?? '')} %.`, chave_idempotencia: `TREINAMENTO_APROVADO:${registro.id}` }, {
          porServico: true,
          definir: { colaborador_id: registro.colaborador_id, acao_id: vazio(registro.acao_id) ? null : registro.acao_id, origem_id: String(registro.id) },
        });
      } catch { /* o ranking é auxiliar */ }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma tentativa registada não se arquiva.'); },
  },
});
