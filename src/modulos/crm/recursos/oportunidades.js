import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ETAPA } from '../opcoes.js';

/** Funil comercial por cliente. */
export const crmOportunidades = definirRecurso({
  nome: 'crm_oportunidades',
  rotulo: 'Oportunidades',
  singular: 'Oportunidade',
  icone: 'acao',
  campoTitulo: 'titulo',
  ordemPadrao: 'proxima_data',
  descricao: 'Negócios em curso: etapa, valor esperado e próxima ação.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'etapa', rotulo: 'Etapa', tipo: 'enum', opcoes: ETAPA, padrao: 'PROSPECCAO', obrigatorio: true, lista: true, filtro: true },
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'valor_estimado_kz', rotulo: 'Valor estimado (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'probabilidade', rotulo: 'Probabilidade (%)', tipo: 'inteiro', min: 0, max: 100 },
    { nome: 'proxima_acao', rotulo: 'Próxima ação', tipo: 'texto', max: 200, lista: true },
    { nome: 'proxima_data', rotulo: 'Data da próxima ação', tipo: 'data', lista: true },
    { nome: 'motivo_perda', rotulo: 'Motivo da perda', tipo: 'textoLongo' },
    { nome: 'origem', rotulo: 'Origem', tipo: 'texto', max: 60 },
  ],
  validar: (r) => (r.etapa === 'PERDIDA' && vazio(r.motivo_perda) ? { motivo_perda: 'Diga porque a oportunidade se perdeu.' } : {}),
  pendencias: [
    { chave: 'sem_proxima', rotulo: 'Sem próxima ação', teste: (r) => !['GANHA', 'PERDIDA'].includes(r.etapa) && vazio(r.proxima_data) },
  ],
  distribuicoes: [{ titulo: 'Funil', campo: 'etapa' }],
});
