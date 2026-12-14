import { definirRecurso } from '../../../nucleo/definir.ts';
import { listaDeComposicao, listaDePortfolio, listaDeTextos } from '../playbook.ts';

/**
 * Playbook de execução (réplica de PlaybookExecucao): um por ação, com resumo, portfólio, direcionamento de qualidade,
 * composição da execução, argumentos de venda e checklist de qualidade (listas JSON validadas e gravadas limpas).
 * Só a gestão grava; os perfis do campo leem. Não se apaga e a ação não muda.
 */
export const playbooksExecucaoCampo = definirRecurso({
  nome: 'playbooks_execucao_campo',
  rotulo: 'Playbooks de execução',
  singular: 'Playbook',
  icone: 'lista',
  campoTitulo: 'resumo',
  ordemPadrao: '-criado_em',
  descricao: 'Guia de execução de cada ação: portfólio, passos, argumentos e checklist.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', max: 200, lista: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 200, lista: true },
    { nome: 'resumo', rotulo: 'Resumo', tipo: 'textoLongo', max: 2000 },
    { nome: 'portfolio', rotulo: 'Portfólio (JSON)', tipo: 'textoLongo', max: 8000, padrao: '[]' },
    { nome: 'direcionamento_qualidade', rotulo: 'Direcionamento de qualidade (JSON)', tipo: 'textoLongo', max: 4000, padrao: '[]' },
    { nome: 'composicao_execucao', rotulo: 'Composição da execução (JSON)', tipo: 'textoLongo', max: 6000, padrao: '[]' },
    { nome: 'argumentos_venda', rotulo: 'Argumentos de venda (JSON)', tipo: 'textoLongo', max: 4000, padrao: '[]' },
    { nome: 'checklist_qualidade', rotulo: 'Checklist de qualidade (JSON)', tipo: 'textoLongo', max: 4000, padrao: '[]' },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, falhar, servicos, usuario }) {
      if (atual && String(final.acao_id) !== String(atual.acao_id)) { falhar(422, 'A ação do playbook não se altera.'); return; }
      const repetido = servicos.store.todos('playbooks_execucao_campo').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id
        && r.id !== atual?.id && String(r.acao_id) === String(final.acao_id));
      if (repetido) erros.acao_id = 'Esta ação já tem playbook.';
      const gravar = (k: string, v: object | null, msg: string) => { if (v === null) erros[k] = msg; else valores[k] = final[k] = JSON.stringify(v); };
      gravar('portfolio', listaDePortfolio(final.portfolio as string | null), 'O portfólio tem de ser uma lista JSON de {categoria, produtos:[{nome, ...}]}.');
      gravar('composicao_execucao', listaDeComposicao(final.composicao_execucao as string | null), 'A composição tem de ser uma lista JSON de {fase, passo, descritor}, com passo.');
      for (const k of ['direcionamento_qualidade', 'argumentos_venda', 'checklist_qualidade']) gravar(k, listaDeTextos(final[k] as string | null), 'Tem de ser uma lista JSON de textos.');
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um playbook não se apaga.'); },
  },
});
