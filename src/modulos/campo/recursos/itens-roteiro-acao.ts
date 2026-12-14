import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { CAMPOS_PASSO, listaDeTextosJson } from '../itens-roteiro.ts';

/**
 * Passos do roteiro da ação (réplica de RoteiroItem do Base44): título obrigatório, tipo de resposta, opções e público
 * como listas JSON validadas e gravadas limpas, pontos ≥ 0, dependência de outro passo da mesma ação. Só a gestão grava.
 * A ação não muda e o passo não depende de si próprio.
 */
export const itensRoteiroAcao = definirRecurso({
  nome: 'itens_roteiro_acao',
  rotulo: 'Passos do roteiro',
  singular: 'Passo do roteiro',
  icone: 'lista',
  campoTitulo: 'titulo',
  ordemPadrao: 'ordem',
  descricao: 'Passos que a equipa executa em cada ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'numero', padrao: 0, lista: true },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 2000 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('tarefa', 'Tarefa', 'azul'), op('pergunta', 'Pergunta', 'amarelo'), op('checklist', 'Checklist', 'verde')], padrao: 'tarefa', lista: true },
    { nome: 'campo_tipo', rotulo: 'Resposta', tipo: 'enum', opcoes: CAMPOS_PASSO.map((c) => op(c, c)), padrao: 'CONCLUSAO' },
    { nome: 'fase', rotulo: 'Fase', tipo: 'enum', opcoes: [op('antes', 'Antes', 'cinza'), op('durante', 'Durante', 'azul'), op('depois', 'Depois', 'verde')], padrao: 'durante', filtro: true },
    { nome: 'obrigatorio', rotulo: 'Obrigatório', tipo: 'booleano', padrao: false },
    { nome: 'opcoes', rotulo: 'Opções (lista JSON)', tipo: 'textoLongo', max: 4000, padrao: '[]' },
    { nome: 'pontos', rotulo: 'Pontos', tipo: 'numero', padrao: 0, lista: true },
    { nome: 'publico', rotulo: 'Público (lista JSON de funções)', tipo: 'textoLongo', max: 2000, padrao: '[]' },
    { nome: 'depende_de_id', rotulo: 'Depende do passo', tipo: 'ref', ref: 'itens_roteiro_acao' },
    { nome: 'evidencia_obrigatoria', rotulo: 'Exige foto de evidência', tipo: 'booleano', padrao: false },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, falhar, servicos, usuario }) {
      if (atual && String(final.acao_id) !== String(atual.acao_id)) { falhar(422, 'A ação do passo não se altera.'); return; }
      if (Number(final.pontos ?? 0) < 0) erros.pontos = 'Os pontos não podem ser negativos.';
      for (const k of ['opcoes', 'publico']) {
        const l = listaDeTextosJson(final[k] as string | null);
        if (l === null) erros[k] = 'Tem de ser uma lista JSON de textos (até 50).'; else valores[k] = final[k] = JSON.stringify(l);
      }
      if (final.depende_de_id) {
        if (atual && String(final.depende_de_id) === String(atual.id)) erros.depende_de_id = 'Um passo não depende de si próprio.';
        else {
          const dep = servicos.store.todos('itens_roteiro_acao').find((r) => r.id === final.depende_de_id && !r.arquivado && r.empresa_id === usuario.empresa_id);
          if (!dep || String(dep.acao_id) !== String(final.acao_id)) erros.depende_de_id = 'O passo de que depende tem de ser da mesma ação.';
        }
      }
    },
  },
});
