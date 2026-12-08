import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { calcularRoi, totaisDespesas, validarAcao } from '../acoes.ts';

/**
 * Ações de campo (réplica de Acao do Base44): campanha com período, estado, orçamento e ROI.
 * ROI é sempre calculado aqui. Só a gestão e a supervisão gravam; promotor e cliente só leem.
 */
export const acoes = definirRecurso({
  nome: 'acoes_campo',
  rotulo: 'Ações',
  singular: 'Ação',
  icone: 'campanha',
  campoTitulo: 'nome',
  ordemPadrao: '-data_inicio',
  descricao: 'Ações promocionais, de trade e sazonais com período, orçamento e resultado.',
  campos: [
    { nome: 'nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('promocional', 'Promocional', 'roxo'), op('trade', 'Trade', 'azul'), op('sazonal', 'Sazonal', 'amarelo'), op('custom', 'Personalizada', 'cinza')], padrao: 'trade', obrigatorio: true, lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('rascunho', 'Rascunho', 'cinza'), op('planeamento', 'Planeamento', 'azul'), op('ativa', 'Ativa', 'verde'), op('concluida', 'Concluída', 'roxo'), op('cancelada', 'Cancelada', 'vermelho')], padrao: 'rascunho', lista: true, filtro: true },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: [op('ALTA', 'Alta', 'vermelho'), op('MEDIA', 'Média', 'amarelo'), op('BAIXA', 'Baixa', 'cinza')], padrao: 'MEDIA', filtro: true },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', lista: true, filtro: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data', lista: true },
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'objetivo', rotulo: 'Objetivo', tipo: 'texto', max: 1000 },
    { nome: 'resultados_esperados', rotulo: 'Resultados esperados', tipo: 'texto', max: 1000 },
    { nome: 'orcamento_total', rotulo: 'Orçamento (Kz)', tipo: 'inteiro', min: 0, padrao: 0, lista: true, somenteLeitura: true, ajuda: 'Calculado: soma do valor planeado das despesas.' },
    { nome: 'custo_real_total', rotulo: 'Custo real (Kz)', tipo: 'inteiro', min: 0, padrao: 0, somenteLeitura: true, ajuda: 'Calculado: soma do valor realizado das despesas.' },
    { nome: 'receita_gerada', rotulo: 'Receita gerada (Kz)', tipo: 'inteiro', min: 0, padrao: 0 },
    { nome: 'roi', rotulo: 'ROI (%)', tipo: 'numero', somenteLeitura: true, lista: true, ajuda: 'Calculado: (receita − custo) / custo × 100.' },
    { nome: 'meta_cobertura', rotulo: 'Meta de cobertura (%)', tipo: 'numero', min: 0, max: 100, padrao: 0 },
    { nome: 'percentagem_execucao', rotulo: '% de execução', tipo: 'numero', min: 0, max: 100, padrao: 0 },
  ],
  validar: (r) => validarAcao(r),
  distribuicoes: [{ titulo: 'Ações por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, valores, final, servicos }) {
      // Orçamento e custo real vêm só das despesas (o Base44 não os aceita do formulário).
      const t = atual ? totaisDespesas(servicos.store.todos('despesas_acao').filter((d) => d.acao_id === atual.id && !d.arquivado)) : { orcamento_total: 0, custo_real_total: 0 };
      Object.assign(valores, t); Object.assign(final, t);
      const roi = calcularRoi(Number(final.receita_gerada ?? 0), Number(final.custo_real_total ?? 0));
      valores.roi = roi; final.roi = roi;
    },
  },
});
