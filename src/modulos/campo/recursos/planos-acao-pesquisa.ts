import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { errosPlano } from '../pesquisa-extra.ts';

/**
 * Plano de ação nascido da pesquisa (réplica de PlanoAcaoPesquisa): título obrigatório, responsável (e-mail válido se dado), prazo,
 * prioridade e estado. Se vier de uma resposta, o nome da origem e a semana vêm do servidor e a origem não muda. Só a gestão.
 */
export const planosAcaoPesquisa = definirRecurso({
  nome: 'planos_acao_pesquisa',
  rotulo: 'Planos de ação da pesquisa',
  singular: 'Plano de ação',
  icone: 'lista',
  campoTitulo: 'titulo',
  ordemPadrao: 'prazo',
  descricao: 'Ações de melhoria a partir das respostas da pesquisa semanal.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'semana', rotulo: 'Semana', tipo: 'texto', max: 20, lista: true, filtro: true },
    { nome: 'tema', rotulo: 'Tema', tipo: 'texto', max: 80 },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 2000 },
    { nome: 'responsavel_nome', rotulo: 'Responsável', tipo: 'texto', max: 200, lista: true },
    { nome: 'responsavel_email', rotulo: 'E-mail do responsável', tipo: 'texto', max: 200 },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'data', lista: true, filtro: true },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: [op('ALTA', 'Alta', 'vermelho'), op('MEDIA', 'Média', 'amarelo'), op('BAIXA', 'Baixa', 'cinza')], padrao: 'MEDIA', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ABERTO', 'Aberto', 'amarelo'), op('EM_CURSO', 'Em curso', 'azul'), op('CONCLUIDO', 'Concluído', 'verde')], padrao: 'ABERTO', lista: true, filtro: true },
    { nome: 'origem_resposta_id', rotulo: 'Resposta de origem', tipo: 'ref', ref: 'respostas_pesquisa_semanal' },
    { nome: 'origem_nome', rotulo: 'Origem', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 2000 },
  ],
  distribuicoes: [{ titulo: 'Planos por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      Object.assign(erros, errosPlano({ titulo: vazio(final.titulo) ? null : String(final.titulo), responsavelEmail: vazio(final.responsavel_email) ? null : String(final.responsavel_email) }));
      if (atual && 'origem_resposta_id' in valores && (valores.origem_resposta_id ?? null) !== (atual.origem_resposta_id ?? null)) erros.origem_resposta_id = 'A origem não se altera.';
      if (Object.keys(erros).length || vazio(final.origem_resposta_id) || atual) return;
      let r;
      try { r = servicos.registros.obterNoEscopo(usuario, 'respostas_pesquisa_semanal', String(final.origem_resposta_id)); } catch { erros.origem_resposta_id = 'Resposta inexistente.'; return; }
      valores.origem_nome = final.origem_nome = String(r.colaborador_nome ?? '');
      if (vazio(final.semana)) valores.semana = final.semana = String(r.semana ?? '');
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um plano não se arquiva: conclui-se.'); },
  },
});
