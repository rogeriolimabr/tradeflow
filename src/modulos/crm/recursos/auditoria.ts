import { definirRecurso } from '../../../nucleo/definir.ts';
import type { Registro } from '../../../nucleo/tipos.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { ENTIDADES_AUDITADAS } from '../auditoria-edicao.ts';

const ENTIDADES = ENTIDADES_AUDITADAS.map((e) => op(e, e, 'azul'));

/** Recurso que a pessoa tem de poder ler para ver a auditoria da entidade (o snapshot repete os valores do registo). */
const RECURSO_DA_ENTIDADE: Record<string, string> = { Influencer: 'crm_influencers', Campanha: 'crm_campanhas', Publicacao: 'crm_publicacoes', Despesa: 'quero_despesas' };
const ENTIDADE_LEGIVEL = (r: Registro, pode: (acao: string, chave: string) => boolean): boolean => {
  const recurso = RECURSO_DA_ENTIDADE[String(r['entidade'] ?? '')];
  return recurso !== undefined && pode('ler', recurso);
};

/**
 * Registo de auditoria das edições do marketing e das despesas (réplica de LogAuditoria do Base44). Só o servidor o cria
 * (a partir de uma operação de controlo) e é imutável: não se edita nem se arquiva; ninguém o cria pelo formulário.
 */
export const crmLogAuditoria = definirRecurso({
  nome: 'crm_log_auditoria',
  rotulo: 'Registo de auditoria',
  singular: 'Registo de auditoria',
  icone: 'escudo',
  campoTitulo: 'tipo',
  ordemPadrao: '-data_hora',
  descricao: 'Quem alterou influencers, campanhas, publicações e despesas, e quando. Só leitura.',
  campos: [
    { nome: 'entidade', rotulo: 'Entidade', tipo: 'enum', opcoes: ENTIDADES, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'entidade_id', rotulo: 'Registo alterado', tipo: 'texto', max: 64, somenteLeitura: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'texto', max: 60, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'resumo', rotulo: 'Resumo', tipo: 'textoLongo', max: 1000, somenteLeitura: true, lista: true },
    { nome: 'operacao_id', rotulo: 'Operação de controlo', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'utilizador_id', rotulo: 'Utilizador', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'utilizador_nome', rotulo: 'Nome do utilizador', tipo: 'texto', max: 120, somenteLeitura: true, lista: true, busca: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
  ],
  escopo: (r, { pode }) => ENTIDADE_LEGIVEL(r, pode),
  distribuicoes: [{ titulo: 'Registos por entidade', campo: 'entidade' }],
  regras: {
    antesDeGravar({ atual, definir, falhar }) {
      if (atual) { falhar(422, 'Um registo de auditoria não se altera.'); return; }
      if (!definir.tipo || !definir.data_hora) falhar(403, 'Só o servidor regista auditoria.');
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um registo de auditoria não se arquiva.'); },
  },
});

/**
 * Operação de controlo de uma edição (réplica de OperacaoControlo do Base44): guarda o snapshot (payload_json) e o estado da
 * publicação da auditoria. Só o servidor a cria e a muda (estado, comprovativo, motivo manual); a pessoa só a consulta.
 */
export const crmOperacoesControlo = definirRecurso({
  nome: 'crm_operacoes_controlo',
  rotulo: 'Operações de controlo',
  singular: 'Operação de controlo',
  icone: 'lista',
  campoTitulo: 'entidade',
  ordemPadrao: '-criado_em',
  descricao: 'Edições à espera de auditoria, confirmadas ou para revisão manual. Só leitura.',
  campos: [
    { nome: 'entidade', rotulo: 'Entidade', tipo: 'enum', opcoes: ENTIDADES, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'entidade_id', rotulo: 'Registo alterado', tipo: 'texto', max: 64, somenteLeitura: true, busca: true },
    { nome: 'payload_json', rotulo: 'Snapshot', tipo: 'textoLongo', max: 16000, somenteLeitura: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PENDENTE', 'Pendente', 'amarelo'), op('CONFIRMADA', 'Confirmada', 'verde'), op('MANUAL', 'Revisão manual', 'vermelho')], padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'motivo_manual', rotulo: 'Motivo da revisão manual', tipo: 'texto', max: 300, somenteLeitura: true, lista: true },
    { nome: 'auditoria_id', rotulo: 'Registo de auditoria', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'auditoria_claim_token', rotulo: 'Reserva da publicação', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
  ],
  pendencias: [
    { chave: 'pendentes', rotulo: 'Pendentes', teste: (r) => r.estado === 'PENDENTE' },
    { chave: 'manuais', rotulo: 'Revisão manual', teste: (r) => r.estado === 'MANUAL' },
  ],
  escopo: (r, { pode }) => ENTIDADE_LEGIVEL(r, pode),
  distribuicoes: [{ titulo: 'Operações por estado', campo: 'estado' }],
  regras: {
    antesDeGravar({ atual, definir, valores, final, falhar }) {
      if (!atual && !definir.estado) { valores.estado = 'PENDENTE'; final.estado = 'PENDENTE'; }
      if (atual) { if (!Object.keys(definir).length) falhar(403, 'Só o servidor altera uma operação de controlo.'); return; }
      if (!definir.payload_json) falhar(403, 'Só o servidor cria operações de controlo.');
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma operação de controlo não se arquiva.'); },
  },
});
