import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { corrigirCowbell, lerRespostasCowbell } from '../quiz.ts';
import { regraDaAcao } from '../regras-pontuacao.ts';

/**
 * Tentativa do quiz Cowbell (réplica de TentativaQuizCowbell): a pessoa envia só as 5 escolhas (0 a 3) de um lote; o servidor corrige
 * com as 5 perguntas ativas do lote, calcula nota (aprovado ≥ 80 %), pontos (20 × nota, só na primeira aprovação) e numera a tentativa
 * por pessoa. Imutável e sem arquivar. O máximo de pontos vem da regra de pontuação (`pontos_quiz_max`, da ação ou da empresa; padrão 20). Os pontos ficam registados aqui e entram no ranking como evento QUIZ_COWBELL (idempotente por tentativa).
 */
export const tentativasQuizCowbell = definirRecurso({
  nome: 'tentativas_quiz_cowbell',
  rotulo: 'Tentativas do quiz Cowbell',
  singular: 'Tentativa do quiz Cowbell',
  icone: 'lista',
  campoTitulo: 'pessoa_nome',
  ordemPadrao: '-data_hora',
  descricao: 'Tentativas do quiz de produtos Cowbell, corrigidas pelo servidor.',
  campos: [
    { nome: 'lote_id', rotulo: 'Lote', tipo: 'texto', obrigatorio: true, max: 80, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true, busca: true },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', obrigatorio: true, ajuda: 'Lista JSON com 5 números de 0 a 3.' },
    { nome: 'acertos', rotulo: 'Acertos', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'total', rotulo: 'Perguntas', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'score', rotulo: 'Nota (%)', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'aprovado', rotulo: 'Resultado', tipo: 'enum', opcoes: [op('SIM', 'Aprovado', 'verde'), op('NAO', 'Reprovado', 'vermelho')], somenteLeitura: true, lista: true, filtro: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos', tipo: 'inteiro', somenteLeitura: true, padrao: 0 },
    { nome: 'tentativa', rotulo: 'N.º da tentativa', tipo: 'inteiro', somenteLeitura: true, lista: true },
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
      let pessoa;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (!vazio(final.acao_id)) { try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; } }
      const respostas = lerRespostasCowbell(final.respostas_json);
      if (!respostas) { erros.respostas_json = 'Envie 5 respostas, cada uma de 0 a 3.'; return; }
      const perguntas = servicos.store.todos('perguntas_quiz_cowbell')
        .filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.lote_id === final.lote_id && r.ativa)
        .sort((a, b) => Number(a.ordem) - Number(b.ordem));
      if (!perguntas.length) { erros.lote_id = 'Lote inexistente.'; return; }
      const anteriores = servicos.store.todos('tentativas_quiz_cowbell').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.colaborador_id === pessoa.id);
      const c = corrigirCowbell(perguntas.map((p) => Number(p.resposta_correta)), respostas, anteriores.some((r) => r.aprovado === 'SIM'),
        regraDaAcao(servicos.store.todos('regras_pontuacao_campo').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id), vazio(final.acao_id) ? '' : String(final.acao_id)).pontos_quiz_max);
      if ('erro' in c) { erros.lote_id = c.erro; return; }
      fixar('pessoa_nome', String(pessoa.nome ?? '')); fixar('respostas_json', JSON.stringify(respostas));
      fixar('acertos', c.resultado.acertos); fixar('total', c.resultado.total); fixar('score', c.resultado.score);
      // Ação com pontuação desligada não dá pontos (como o roteiro): grava 0, para o ecrã não mostrar o que o ranking não tem.
      const acaoPont = vazio(final.acao_id) ? undefined : servicos.store.todos('acoes_campo').find((a) => a.id === final.acao_id);
      const semPontuacao = !!acaoPont && (acaoPont.pontuacao_ativa === false || acaoPont.pontuacao_ativa === 0);
      fixar('aprovado', c.resultado.aprovado ? 'SIM' : 'NAO'); fixar('pontos_ganhos', semPontuacao ? 0 : c.resultado.pontos);
      fixar('tentativa', anteriores.length + 1); fixar('dia', dataDeLuanda()); fixar('data_hora', new Date().toISOString());
    },
    // Aprovação com pontos → evento no ranking (idempotente por tentativa; o ranking é auxiliar e nunca impede a tentativa).
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      const pontos = Number(registro.pontos_ganhos ?? 0);
      if (!(pontos > 0) || vazio(registro.colaborador_id)) return;
      // Ação com pontuação desligada não dá pontos no ranking (como a presença e o roteiro); sem o campo vale ligada.
      const acaoReg = vazio(registro.acao_id) ? undefined : servicos.store.todos('acoes_campo').find((a) => a.id === registro.acao_id);
      if (acaoReg && (acaoReg.pontuacao_ativa === false || acaoReg.pontuacao_ativa === 0)) return;
      try {
        servicos.registros.criar(usuario, 'eventos_performance_campo', { tipo: 'QUIZ_COWBELL', pontos, motivo: `Quiz Cowbell, tentativa ${String(registro.tentativa ?? '')}`, chave_idempotencia: `QUIZ_COWBELL:${registro.id}` }, {
          porServico: true,
          definir: { colaborador_id: registro.colaborador_id, acao_id: vazio(registro.acao_id) ? null : registro.acao_id, origem_id: String(registro.id) },
        });
      } catch { /* o ranking é auxiliar */ }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma tentativa registada não se arquiva.'); },
  },
});
