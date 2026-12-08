import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { TIPO_OCORRENCIA, PRIORIDADE } from '../opcoes.js';

const ENTIDADES = [op('OCORRENCIA', 'Ocorrência', 'azul'), op('CHECK_DIARIO', 'Check diário', 'verde')];

/**
 * SLA configurável (réplica de SlaConfig do Base44): horas para resolver uma ocorrência, por tipo ou por prioridade.
 * Só a gestão mexe; o prazo das ocorrências novas usa a regra ativa mais específica (tipo > prioridade > padrão).
 */
export const slaConfig = definirRecurso({
  nome: 'sla_config',
  rotulo: 'SLA de prazos',
  singular: 'Regra de SLA',
  icone: 'relogio',
  campoTitulo: 'categoria',
  ordemPadrao: 'entidade',
  descricao: 'Horas para resolver uma ocorrência. A regra por tipo vale mais do que a regra por prioridade; crítica nunca passa de 4 h.',
  campos: [
    { nome: 'entidade', rotulo: 'Aplica-se a', tipo: 'enum', opcoes: ENTIDADES, obrigatorio: true, padrao: 'OCORRENCIA', lista: true, filtro: true },
    { nome: 'categoria', rotulo: 'Tipo de ocorrência', tipo: 'enum', opcoes: TIPO_OCORRENCIA, lista: true, filtro: true, ajuda: 'Deixe vazio para uma regra só por prioridade.' },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: PRIORIDADE, lista: true, filtro: true },
    { nome: 'sla_horas', rotulo: 'Prazo (horas)', tipo: 'inteiro', obrigatorio: true, min: 1, max: 720, lista: true },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true },
  ],
  regras: {
    antesDeGravar({ atual, final, erros, servicos, usuario }) {
      if (vazio(final.categoria) && vazio(final.prioridade)) erros.categoria = 'Escolha o tipo ou a prioridade.';
      // Uma regra ativa por entidade, tipo e prioridade.
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      const repetida = servicos.store.todos('sla_config').find((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa
        && r.entidade === final.entidade && (r.categoria ?? '') === (final.categoria ?? '') && (r.prioridade ?? '') === (final.prioridade ?? ''));
      if (repetida) erros.sla_horas = 'Já existe uma regra igual; edite essa.';
    },
  },
});
