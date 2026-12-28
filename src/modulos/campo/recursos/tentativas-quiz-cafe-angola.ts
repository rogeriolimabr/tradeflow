import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { corrigirCafe, lerRespostasCafe } from '../quiz.ts';

/**
 * Tentativa do quiz Café Angola (réplica de TentativaQuizCafeAngola): a pessoa envia só as 10 escolhas (0 a 3) de um lote; o servidor
 * corrige com as 10 perguntas ativas do lote, calcula a nota (acertos × 10, aprovado ≥ 70 %), os pontos (20 × nota, só na primeira
 * aprovação da pessoa) e numera a tentativa por pessoa. Imutável e sem arquivar. A 1.ª aprovação lança TREINAMENTO_APROVADO no ranking
 * (idempotente por pessoa, como no Base44: chave `quiz-cafe-angola:first-approved`).
 */
export const tentativasQuizCafeAngola = definirRecurso({
  nome: 'tentativas_quiz_cafe_angola',
  rotulo: 'Tentativas do quiz Café Angola',
  singular: 'Tentativa do quiz Café Angola',
  icone: 'lista',
  campoTitulo: 'pessoa_nome',
  ordemPadrao: '-data_hora',
  descricao: 'Tentativas do quiz de Café Angola (Cafrica), corrigidas pelo servidor.',
  campos: [
    { nome: 'lote_id', rotulo: 'Lote', tipo: 'texto', obrigatorio: true, max: 80, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true, busca: true },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', obrigatorio: true, ajuda: 'Lista JSON com 10 números de 0 a 3.' },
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
      const respostas = lerRespostasCafe(final.respostas_json);
      if (!respostas) { erros.respostas_json = 'Envie 10 respostas, cada uma de 0 a 3.'; return; }
      const perguntas = servicos.store.todos('perguntas_quiz_cafe_angola')
        .filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.lote_id === final.lote_id && r.ativa)
        .sort((a, b) => Number(a.ordem) - Number(b.ordem));
      if (!perguntas.length) { erros.lote_id = 'Lote inexistente.'; return; }
      const anteriores = servicos.store.todos('tentativas_quiz_cafe_angola').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.colaborador_id === pessoa.id);
      const c = corrigirCafe(perguntas.map((p) => Number(p.resposta_correta)), respostas, anteriores.some((r) => r.aprovado === 'SIM'));
      if ('erro' in c) { erros.lote_id = c.erro; return; }
      fixar('pessoa_nome', String(pessoa.nome ?? '')); fixar('respostas_json', JSON.stringify(respostas));
      fixar('acertos', c.resultado.acertos); fixar('total', c.resultado.total); fixar('score', c.resultado.score);
      fixar('aprovado', c.resultado.aprovado ? 'SIM' : 'NAO'); fixar('pontos_ganhos', c.resultado.pontos);
      fixar('tentativa', anteriores.length + 1); fixar('dia', dataDeLuanda()); fixar('data_hora', new Date().toISOString());
    },
    // Primeira aprovação com pontos → evento no ranking (idempotente por pessoa; o ranking é auxiliar e nunca impede a tentativa).
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      const pontos = Number(registro.pontos_ganhos ?? 0);
      if (!(pontos > 0) || vazio(registro.colaborador_id)) return;
      try {
        servicos.registros.criar(usuario, 'eventos_performance_campo', { tipo: 'TREINAMENTO_APROVADO', pontos, motivo: `Quiz Café Angola aprovado com ${String(registro.score ?? '')} %.`, chave_idempotencia: `quiz-cafe-angola:first-approved:${String(registro.colaborador_id)}` }, {
          porServico: true,
          definir: { colaborador_id: registro.colaborador_id, origem_id: String(registro.id) },
        });
      } catch { /* o ranking é auxiliar */ }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma tentativa registada não se arquiva.'); },
  },
});
