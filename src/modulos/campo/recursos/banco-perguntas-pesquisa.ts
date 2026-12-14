import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { errosBanco } from '../pesquisa-extra.ts';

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
 * Banco de perguntas (réplica de BancoPerguntaPesquisa): perguntas reutilizáveis por função (inclui CONSUMIDOR e COORDENADOR),
 * opcionalmente de uma ação, com dia da rotação (0 = fora), bloco 1–6, ordem e «ativo». Mesmas regras de opção/bloco da pergunta semanal.
 * Só a gestão escreve; as perguntas desativam-se em vez de se arquivar.
 */
export const bancoPerguntasPesquisa = definirRecurso({
  nome: 'banco_perguntas_pesquisa',
  rotulo: 'Banco de perguntas',
  singular: 'Pergunta do banco',
  icone: 'lista',
  campoTitulo: 'enunciado',
  ordemPadrao: 'ordem',
  descricao: 'Perguntas reutilizáveis das pesquisas, por função e ação.',
  campos: [
    { nome: 'enunciado', rotulo: 'Pergunta', tipo: 'texto', max: 500, obrigatorio: true, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('DIA', 'Do dia', 'azul'), op('CONQUISTA', 'Conquista', 'verde'), op('IA', 'IA', 'roxo'), op('LIVRE', 'Livre', 'cinza')], padrao: 'DIA', filtro: true },
    { nome: 'tema', rotulo: 'Tema', tipo: 'texto', max: 80 },
    { nome: 'funcao_alvo', rotulo: 'Para quem', tipo: 'enum', opcoes: [op('ESCRITORIO_GESTAO', 'Escritório e gestão', 'azul'), op('SUPERVISOR', 'Supervisão', 'amarelo'), op('CAMPO', 'Campo', 'verde'), op('CONSUMIDOR', 'Consumidor', 'roxo'), op('COORDENADOR', 'Coordenação', 'cinza')], obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true, ajuda: 'Vazio = vale para todas as ações.' },
    { nome: 'tipo_resposta', rotulo: 'Tipo de resposta', tipo: 'enum', opcoes: [op('TEXTO', 'Texto', 'cinza'), op('LOJA', 'Loja', 'azul'), op('OPCAO', 'Opção', 'verde')], padrao: 'TEXTO' },
    { nome: 'opcoes', rotulo: 'Opções (JSON)', tipo: 'texto', max: 2000, ajuda: 'Lista JSON de textos; só para perguntas de opção.' },
    { nome: 'dia_semana', rotulo: 'Dia da rotação (0–7)', tipo: 'numero', min: 0, max: 7, padrao: 0, ajuda: '1 = segunda … 7 = domingo; 0 = fora da rotação diária.' },
    { nome: 'bloco', rotulo: 'Bloco (1–6)', tipo: 'numero', min: 1, max: 6, padrao: 1, filtro: true },
    { nome: 'versao_pergunta', rotulo: 'Versão', tipo: 'texto', max: 20, padrao: 'atual' },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'numero', min: 0, padrao: 0, lista: true },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 1000 },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { valores, final, erros } = ctx;
      const opcoes = lerOpcoes(final.opcoes);
      if (opcoes === null) { erros.opcoes = 'As opções têm de ser uma lista JSON de textos.'; return; }
      Object.assign(erros, errosBanco({
        enunciado: vazio(final.enunciado) ? null : String(final.enunciado), bloco: vazio(final.bloco) ? null : Number(final.bloco),
        tipoResposta: vazio(final.tipo_resposta) ? null : String(final.tipo_resposta), opcoes, diaSemana: vazio(final.dia_semana) ? null : Number(final.dia_semana),
      }));
      if (Object.keys(erros).length) return;
      valores.enunciado = final.enunciado = String(final.enunciado).trim();
      valores.opcoes = final.opcoes = opcoes.length ? JSON.stringify(opcoes) : null;
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pergunta do banco não se arquiva: desativa-se.'); },
  },
});
