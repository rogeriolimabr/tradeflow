import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { errosPergunta } from '../pesquisa-semanal.ts';

/** Lê a lista de opções (JSON de textos); inválido ⇒ null. */
// tipo-unknown: valor bruto do formulário, validado dentro da função
function lerOpcoes(bruto: unknown): string[] | null {
  if (vazio(bruto)) return [];
  try {
    const v: unknown = JSON.parse(String(bruto)); // tipo-unknown: JSON vindo do cliente, validado a seguir
    return Array.isArray(v) && v.every((x) => typeof x === 'string') ? v.map((x) => x.trim()).filter(Boolean) : null;
  } catch { return null; }
}

/**
 * Pergunta da pesquisa semanal (réplica de PerguntaPesquisaSemanal): enunciado, função-alvo (conjunto), bloco 1–6 e tipo de resposta
 * (texto, loja ou opção com opções). A semana vem da pesquisa; a pesquisa não muda depois de criada. Só a gestão escreve; não se arquiva.
 */
export const perguntasPesquisaSemanal = definirRecurso({
  nome: 'perguntas_pesquisa_semanal',
  rotulo: 'Perguntas da pesquisa',
  singular: 'Pergunta da pesquisa',
  icone: 'lista',
  campoTitulo: 'enunciado',
  ordemPadrao: 'ordem',
  descricao: 'Perguntas de cada pesquisa semanal, por função e bloco.',
  campos: [
    { nome: 'pesquisa_id', rotulo: 'Pesquisa', tipo: 'ref', ref: 'pesquisas_semanais_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'semana', rotulo: 'Semana', tipo: 'texto', max: 20, somenteLeitura: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'numero', min: 0, padrao: 0, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('DIA', 'Do dia', 'azul'), op('CONQUISTA', 'Conquista', 'verde'), op('IA', 'IA', 'roxo'), op('LIVRE', 'Livre', 'cinza')], padrao: 'DIA', filtro: true },
    { nome: 'tema', rotulo: 'Tema', tipo: 'texto', max: 80 },
    { nome: 'enunciado', rotulo: 'Pergunta', tipo: 'texto', max: 500, obrigatorio: true, lista: true, busca: true },
    { nome: 'funcao_alvo', rotulo: 'Para quem', tipo: 'enum', opcoes: [op('ESCRITORIO_GESTAO', 'Escritório e gestão', 'azul'), op('SUPERVISOR', 'Supervisão', 'amarelo'), op('CAMPO', 'Campo', 'verde')], obrigatorio: true, lista: true, filtro: true },
    { nome: 'bloco', rotulo: 'Bloco (1–6)', tipo: 'numero', min: 1, max: 6, padrao: 1, lista: true, filtro: true },
    { nome: 'versao_pergunta', rotulo: 'Versão', tipo: 'texto', max: 20, padrao: 'atual', ajuda: '«atual» entra na rotação; outra versão guarda o histórico.' },
    { nome: 'tipo_resposta', rotulo: 'Tipo de resposta', tipo: 'enum', opcoes: [op('TEXTO', 'Texto', 'cinza'), op('LOJA', 'Loja', 'azul'), op('OPCAO', 'Opção', 'verde')], padrao: 'TEXTO' },
    { nome: 'opcoes', rotulo: 'Opções (JSON)', tipo: 'texto', max: 2000, ajuda: 'Lista JSON de textos; só para perguntas de opção.' },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'pesquisa_id' in valores && valores.pesquisa_id !== atual.pesquisa_id) { erros.pesquisa_id = 'Não se altera depois de criada.'; return; }
      const opcoes = lerOpcoes(final.opcoes);
      if (opcoes === null) { erros.opcoes = 'As opções têm de ser uma lista JSON de textos.'; return; }
      Object.assign(erros, errosPergunta({
        enunciado: vazio(final.enunciado) ? null : String(final.enunciado), bloco: vazio(final.bloco) ? null : Number(final.bloco),
        tipoResposta: vazio(final.tipo_resposta) ? null : String(final.tipo_resposta), opcoes,
      }));
      if (Object.keys(erros).length) return;
      let pesquisa;
      try { pesquisa = servicos.registros.obterNoEscopo(usuario, 'pesquisas_semanais_campo', String(final.pesquisa_id)); } catch { erros.pesquisa_id = 'Pesquisa inexistente.'; return; }
      fixar('semana', String(pesquisa.semana ?? ''));
      fixar('enunciado', String(final.enunciado).trim());
      fixar('opcoes', opcoes.length ? JSON.stringify(opcoes) : null);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pergunta não se arquiva: muda-se a versão.'); },
  },
});
