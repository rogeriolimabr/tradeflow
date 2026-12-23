import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { errosConsumidor, type ItemConsumidor } from '../pesquisa-extra.ts';

/** Lê uma lista JSON de objetos; qualquer outra forma ⇒ null. */
// tipo-unknown: valor bruto do formulário, validado dentro da função
function lerLista(bruto: unknown): Record<string, unknown>[] | null {
  try {
    const v: unknown = JSON.parse(String(bruto)); // tipo-unknown: JSON vindo do cliente, validado a seguir
    return Array.isArray(v) && v.every((x) => x && typeof x === 'object' && !Array.isArray(x)) ? (v as Record<string, unknown>[]) : null;
  } catch { return null; }
}

/**
 * Pesquisa do consumidor feita pela promotora na ação (réplica de PesquisaConsumidor / pesquisaConsumidorCampo.salvar_pesquisa):
 * perguntas e respostas obrigatórias (no máximo 10), nome do consumidor obrigatório, todas as perguntas respondidas (por id ou posição),
 * idade 1–120 se dada. Ação, nomes e dia vêm do servidor; a promotora regista em seu nome; imutável e sem arquivar.
 */
export const pesquisasConsumidor = definirRecurso({
  nome: 'pesquisas_consumidor',
  rotulo: 'Pesquisas do consumidor',
  singular: 'Pesquisa do consumidor',
  icone: 'lista',
  campoTitulo: 'consumidor_nome',
  ordemPadrao: '-data',
  descricao: 'Respostas dos consumidores às perguntas da ação, recolhidas pela equipa de campo.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'loja', rotulo: 'Loja', tipo: 'texto', max: 200, lista: true, filtro: true },
    { nome: 'produto_nome', rotulo: 'Produto', tipo: 'texto', max: 200 },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'perguntas_json', rotulo: 'Perguntas', tipo: 'textoLongo', ajuda: 'Lista JSON [{id, enunciado}].' },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', ajuda: 'Lista JSON [{id, resposta}].' },
    { nome: 'consumidor_nome', rotulo: 'Consumidor', tipo: 'texto', max: 120, lista: true, busca: true },
    { nome: 'consumidor_idade', rotulo: 'Idade', tipo: 'numero', min: 1, max: 120 },
    { nome: 'genero', rotulo: 'Género', tipo: 'texto', max: 30 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 1000 },
  ],
  escopo: (r, c) => escopoDoColaborador(r, c),
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Uma pesquisa registada não se altera.'); return; }
      const err = fixarColaborador(ctx);
      if (err) { erros.colaborador_id = err; return; }
      let acao; let pessoa;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      const perguntas = vazio(final.perguntas_json) ? [] : lerLista(final.perguntas_json);
      const respostas = vazio(final.respostas_json) ? [] : lerLista(final.respostas_json);
      if (!perguntas) { erros.perguntas_json = 'As perguntas têm de ser uma lista JSON.'; return; }
      if (!respostas) { erros.respostas_json = 'As respostas têm de ser uma lista JSON.'; return; }
      const itens: ItemConsumidor[] = respostas.map((r) => ({ id: String(r.id ?? ''), resposta: String(r.resposta ?? r.valor ?? '') }));
      const e = errosConsumidor({
        nome: vazio(final.consumidor_nome) ? null : String(final.consumidor_nome),
        perguntas: perguntas.map((p) => ({ id: String(p.id ?? '') })), respostas: itens, idade: vazio(final.consumidor_idade) ? null : Number(final.consumidor_idade),
        genero: vazio(final.genero) ? null : String(final.genero),
        exigeIdade: acao.pesquisa_consumidor_exige_idade === true || acao.pesquisa_consumidor_exige_idade === 1,
        exigeGenero: acao.pesquisa_consumidor_exige_genero === true || acao.pesquisa_consumidor_exige_genero === 1,
      });
      if (e) { erros[e.campo] = e.mensagem; return; }
      fixar('acao_nome', String(acao.nome ?? '')); fixar('colaborador_nome', String(pessoa.nome ?? '')); fixar('data', dataDeLuanda());
      fixar('perguntas_json', JSON.stringify(perguntas)); fixar('respostas_json', JSON.stringify(respostas));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pesquisa registada não se arquiva.'); },
  },
});
