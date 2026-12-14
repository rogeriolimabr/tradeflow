import { definirRecurso } from '../../../nucleo/definir.ts';

/**
 * Item do menu do campo (réplica de ConfiguracaoNavegacao): chave, rota e nome de exibição obrigatórios, uma chave por empresa.
 * Todos os perfis do campo leem; só a gestão grava. Não se apaga: desativa-se. As «notas internas» do Base44 ficam de fora.
 */
export const configuracaoNavegacaoCampo = definirRecurso({
  nome: 'configuracao_navegacao_campo',
  rotulo: 'Navegação do campo',
  singular: 'Item do menu',
  icone: 'lista',
  campoTitulo: 'nome_exibicao',
  ordemPadrao: 'ordem',
  descricao: 'Itens do menu do campo: nome, ordem, grupo e visibilidade.',
  campos: [
    { nome: 'chave', rotulo: 'Chave', tipo: 'texto', obrigatorio: true, max: 80, lista: true, busca: true },
    { nome: 'rota', rotulo: 'Rota', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'nome_padrao', rotulo: 'Nome padrão', tipo: 'texto', max: 120 },
    { nome: 'nome_exibicao', rotulo: 'Nome de exibição', tipo: 'texto', obrigatorio: true, max: 120, lista: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', padrao: 0, min: 0, lista: true },
    { nome: 'grupo', rotulo: 'Grupo', tipo: 'texto', max: 80, lista: true, filtro: true },
    { nome: 'apenas_admin', rotulo: 'Só gestão', tipo: 'booleano', padrao: false },
    { nome: 'icone', rotulo: 'Ícone', tipo: 'texto', max: 60 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      for (const k of ['chave', 'rota', 'nome_exibicao']) { const v = String(final[k] ?? '').trim(); valores[k] = final[k] = v; if (!v) erros[k] = 'Preencha este campo.'; }
      const repetida = servicos.store.todos('configuracao_navegacao_campo').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.id !== atual?.id && r.chave === final.chave);
      if (repetida) erros.chave = 'Já existe um item com esta chave.';
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um item do menu não se apaga: desative-o.'); },
  },
});
