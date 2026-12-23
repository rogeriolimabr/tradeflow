import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { avaliarResposta, conjuntoPorFuncao, perguntasDoConjunto } from '../pesquisa-semanal.ts';

/** Lê o objeto {pergunta_id: texto}; qualquer outra forma ⇒ null. */
// tipo-unknown: valor bruto do formulário, validado dentro da função
function lerRespostas(bruto: unknown): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(String(bruto)); // tipo-unknown: JSON vindo do cliente, validado a seguir
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch { return null; }
}

/**
 * Resposta à pesquisa semanal (réplica de RespostaPesquisaSemanal / pesquisaCampo.responder do Base44): uma por pessoa e pesquisa.
 * O conjunto de perguntas vem da função da ficha do colaborador (sem conjunto, como motorista, não responde). Os blocos 1, 2 e 6 são
 * obrigatórios quando têm perguntas; resposta com menos de 3 letras não conta; opção só aceita as opções. Aproveitamento, pontos,
 * nomes e dia vêm do servidor; não se altera nem se arquiva. Os pontos > 0 lançam PESQUISA_SEMANAL no ranking (idempotente por resposta).
 */
export const respostasPesquisaSemanal = definirRecurso({
  nome: 'respostas_pesquisa_semanal',
  rotulo: 'Respostas da pesquisa',
  singular: 'Resposta da pesquisa',
  icone: 'lista',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-data',
  descricao: 'Respostas das pessoas do campo à pesquisa semanal, com aproveitamento e pontos.',
  campos: [
    { nome: 'pesquisa_id', rotulo: 'Pesquisa', tipo: 'ref', ref: 'pesquisas_semanais_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'semana', rotulo: 'Semana', tipo: 'texto', max: 20, somenteLeitura: true, lista: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'funcao', rotulo: 'Função', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'funcao_alvo', rotulo: 'Conjunto', tipo: 'texto', max: 40, somenteLeitura: true, filtro: true },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', ajuda: 'Ao enviar: objeto JSON {id da pergunta: texto}. Fica guardada a lista das respostas válidas.' },
    { nome: 'acertos', rotulo: 'Respondidas', tipo: 'numero', padrao: 0, somenteLeitura: true },
    { nome: 'total', rotulo: 'Perguntas', tipo: 'numero', padrao: 0, somenteLeitura: true },
    { nome: 'aproveitamento', rotulo: 'Aproveitamento (%)', tipo: 'numero', padrao: 0, somenteLeitura: true, lista: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos', tipo: 'numero', padrao: 0, somenteLeitura: true, lista: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
  ],
  unicos: [['pesquisa_id', 'colaborador_id']],
  escopo: (r, c) => escopoDoColaborador(r, c),
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Uma resposta enviada não se altera.'); return; }
      const err = fixarColaborador(ctx);
      if (err) { erros.colaborador_id = err; return; }
      let pesquisa; let pessoa;
      try { pesquisa = servicos.registros.obterNoEscopo(usuario, 'pesquisas_semanais_campo', String(final.pesquisa_id)); } catch { erros.pesquisa_id = 'Pesquisa inexistente.'; return; }
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (!pesquisa.ativo) { erros.pesquisa_id = 'Esta pesquisa está desativada.'; return; }
      const funcao = vazio(pessoa.funcao) ? null : String(pessoa.funcao);
      const conjunto = conjuntoPorFuncao(funcao);
      if (!conjunto) { falhar(403, 'O teu perfil não está classificado para responder à pesquisa.'); return; }
      const dadas = lerRespostas(final.respostas_json);
      if (!dadas) { erros.respostas_json = 'As respostas têm de ser um objeto JSON {id da pergunta: texto}.'; return; }
      const perguntas = perguntasDoConjunto(servicos.registros.filtrar(usuario, 'perguntas_pesquisa_semanal', { pesquisa_id: String(pesquisa.id) }), conjunto);
      const lerOpcoes = (v: unknown): string[] => { try { const o: unknown = JSON.parse(String(v)); return Array.isArray(o) ? o.map(String) : []; } catch { return []; } }; // tipo-unknown: JSON guardado, lido como lista de textos
      const r = avaliarResposta(
        perguntas.map((p) => ({ id: String(p.id), bloco: Number(p.bloco ?? 1), opcoes: vazio(p.opcoes) ? [] : lerOpcoes(p.opcoes), tipoResposta: String(p.tipo_resposta ?? 'TEXTO') })),
        dadas, Number(pesquisa.pontos_por_acerto ?? 2),
      );
      if (r.erro) { falhar(r.erro.status, r.erro.mensagem); return; }
      fixar('semana', String(pesquisa.semana ?? '')); fixar('colaborador_nome', String(pessoa.nome ?? '')); fixar('funcao', funcao); fixar('funcao_alvo', conjunto);
      fixar('respostas_json', JSON.stringify(r.detalhe)); fixar('acertos', r.respondidas); fixar('total', r.total);
      fixar('aproveitamento', r.aproveitamento); fixar('pontos_ganhos', r.pontos); fixar('data', dataDeLuanda());
    },
    // Pontos → evento no ranking (como awardPoints de pesquisaCampo; o ranking é auxiliar e nunca impede a resposta).
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      const pontos = Number(registro.pontos_ganhos ?? 0);
      if (!(pontos > 0) || vazio(registro.colaborador_id)) return;
      try {
        servicos.registros.criar(usuario, 'eventos_performance_campo', { tipo: 'PESQUISA_SEMANAL', pontos, motivo: `Reflexão diária ${String(registro.semana ?? '')} (${String(registro.funcao_alvo ?? '')})`, chave_idempotencia: `PESQUISA_SEMANAL:${registro.id}` }, {
          porServico: true,
          definir: { colaborador_id: registro.colaborador_id, origem_id: String(registro.id) },
        });
      } catch { /* o ranking é auxiliar */ }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma resposta não se arquiva.'); },
  },
});
