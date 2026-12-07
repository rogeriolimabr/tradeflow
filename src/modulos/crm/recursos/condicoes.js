import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { MODALIDADE } from '../opcoes.js';

/** Condição de pagamento do cliente. Só uma ativa de cada vez; o limite vazio é "não definido" (não é zero). */
export const crmCondicoes = definirRecurso({
  nome: 'crm_condicoes_pagamento',
  rotulo: 'Condições de pagamento',
  singular: 'Condição de pagamento',
  icone: 'etiqueta',
  campoTitulo: 'cliente_id',
  ordemPadrao: 'cliente_id',
  descricao: 'Pronto ou crédito, prazo e limite de cada cliente. Para mudar, desative a atual e crie outra (fica o histórico).',
  campos: [
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'modalidade', rotulo: 'Modalidade', tipo: 'enum', opcoes: MODALIDADE, obrigatorio: true, lista: true, filtro: true },
    { nome: 'prazo_dias', rotulo: 'Prazo (dias)', tipo: 'inteiro', min: 1, max: 365, lista: true },
    { nome: 'limite_credito', rotulo: 'Limite de crédito (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'ativo', rotulo: 'Em vigor', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'aprovado_por', rotulo: 'Aprovado por', tipo: 'texto', max: 80 },
    { nome: 'aprovado_em', rotulo: 'Aprovado em', tipo: 'dataHora' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  validar: (r) => (r.modalidade === 'CREDITO_PERMITIDO' && vazio(r.prazo_dias) ? { prazo_dias: 'Indique o prazo do crédito.' } : {}),
  regras: {
    antesDeGravar({ usuario, atual, final, erros, servicos }) {
      if (!final.ativo || !final.cliente_id) return;
      const outra = servicos.registros.filtrar(usuario, 'crm_condicoes_pagamento', { cliente_id: final.cliente_id, ativo: 'true' }).find((c) => c.id !== atual?.id);
      if (outra) erros.ativo = 'Este cliente já tem uma condição em vigor: desative-a primeiro.';
    },
  },
});
