import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('APROVADO', 'Aprovado', 'verde'), op('REJEITADO', 'Rejeitado', 'vermelho')];
// Só o servidor mexe nestes campos (a decisão passa pelas ações aprovar/rejeitar).
const DO_SERVIDOR = ['status', 'aprovado_por_user_id', 'aprovado_por_nome', 'aprovado_em', 'cadastrado_por_user_id', 'cadastrado_por_nome', 'cliente_codigo', 'mes', 'data_cadastro', 'is_teste'] as const;
const MAX_MOTIVO = 500;

/** Data de hoje em Luanda (UTC+1, sem horário de verão), AAAA-MM-DD. */
export function hojeEmLuanda(instante = new Date()): string {
  return new Date(instante.getTime() + 3_600_000).toISOString().slice(0, 10);
}

/**
 * Aprovação de cadastros de prospeção (réplica de AprovacaoProspeccao + aprovarProspeccaoOlive do Base44): o vendedor regista o
 * prospeto (cliente) e o pedido nasce PENDENTE; só a supervisão (admin, gestor, supervisor) decide, uma única vez. Aprovar ativa o
 * cliente; rejeitar inativa-o (motivo cortado a 500). Quem decidiu e quando, quem cadastrou, o mês (AAAA-MM de Luanda) e o código
 * do cliente vêm do servidor. Um prospeto só tem um pedido em aberto; o reenvio (mesmo request_id) não duplica. Não se arquiva.
 */
export const crmAprovacoesProspeccao = definirRecurso({
  nome: 'crm_aprovacoes_prospeccao',
  rotulo: 'Aprovações de prospeção',
  singular: 'Aprovação de prospeção',
  icone: 'checklist',
  campoTitulo: 'cliente_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Cadastros de prospetos à espera da supervisão: aprovar ativa o cliente, rejeitar inativa-o. Tabela mensal de aprovados.',
  campos: [
    { nome: 'cliente_id', rotulo: 'Prospeto (cliente)', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do prospeto', tipo: 'texto', max: 120, lista: true, busca: true },
    { nome: 'cliente_codigo', rotulo: 'Código', tipo: 'texto', max: 30, somenteLeitura: true, lista: true },
    { nome: 'cadastrado_por_user_id', rotulo: 'Cadastrado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'cadastrado_por_nome', rotulo: 'Cadastrado por', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'aprovado_por_user_id', rotulo: 'Decidido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'aprovado_por_nome', rotulo: 'Decidido por', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'aprovado_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'mes', rotulo: 'Mês (AAAA-MM)', tipo: 'texto', max: 7, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'data_cadastro', rotulo: 'Dia do cadastro', tipo: 'data', somenteLeitura: true },
    { nome: 'dados_json', rotulo: 'Dados do prospeto (JSON)', tipo: 'textoLongo', max: 8000, ajuda: 'Cópia dos dados do prospeto para pré-visualização.' },
    { nome: 'motivo_rejeicao', rotulo: 'Motivo da rejeição', tipo: 'texto', max: MAX_MOTIVO },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
    { nome: 'request_id', rotulo: 'Identificador do pedido', tipo: 'texto', max: 80, obrigatorio: true, ajuda: 'Impede aprovações duplicadas no reenvio.' },
  ],
  unicos: [['request_id']],
  distribuicoes: [{ titulo: 'Cadastros por estado', campo: 'status' }, { titulo: 'Cadastros por mês', campo: 'mes' }],
  pendencias: [{ chave: 'por_decidir', rotulo: 'Cadastros por decidir', teste: (r) => r.status === 'PENDENTE' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // depois de criada só o texto de pré-visualização muda; a decisão e a origem são do servidor
        if ('cliente_id' in valores && valores.cliente_id !== atual.cliente_id) erros.cliente_id = 'O prospeto não muda.';
        if ('request_id' in valores && valores.request_id !== atual.request_id) erros.request_id = 'O identificador do pedido não muda.';
        for (const k of DO_SERVIDOR) fixar(k, (atual[k] ?? null) as string | boolean | null);
        fixar('cliente_nome', String(atual.cliente_nome ?? ''));
        if (atual.status !== 'PENDENTE') falhar(409, `Cadastro já decidido (${String(atual.status)}).`);
      } else {
        const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('crm_clientes', String(final.cliente_id));
        if (!cliente) return falhar(422, 'Prospeto (cliente) inexistente.');
        if (String(cliente.empresa_id ?? '') !== String(final.empresa_id ?? cliente.empresa_id)) return falhar(403, 'O prospeto é de outra empresa.');
        const aberto = servicos.store.todos('crm_aprovacoes_prospeccao').some((r) => r.cliente_id === cliente.id && r.status === 'PENDENTE' && !r.arquivado);
        if (aberto) return falhar(409, 'Este prospeto já tem um cadastro por decidir.');
        const agora = new Date();
        fixar('status', 'PENDENTE');
        for (const k of ['aprovado_por_user_id', 'aprovado_por_nome', 'aprovado_em'] as const) fixar(k, null);
        fixar('cliente_nome', String(cliente.nome ?? ''));
        fixar('cliente_codigo', vazio(cliente.codigo) ? null : String(cliente.codigo));
        fixar('cadastrado_por_user_id', usuario.id);
        fixar('cadastrado_por_nome', usuario.nome ?? null);
        fixar('data_cadastro', hojeEmLuanda(agora));
        fixar('mes', hojeEmLuanda(agora).slice(0, 7));
        fixar('is_teste', false);
        fixar('motivo_rejeicao', null);
      }
      if (!vazio(final.dados_json)) {
        try {
          const j: unknown = JSON.parse(String(final.dados_json)); // tipo-unknown: JSON ainda não validado
          if (j === null || typeof j !== 'object' || Array.isArray(j)) erros.dados_json = 'Os dados do prospeto têm de ser um objeto JSON.';
        } catch { erros.dados_json = 'Os dados do prospeto não são JSON válido.'; }
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um cadastro de prospeção não se arquiva.'); },
  },
  acoes: [
    { chave: 'aprovar', rotulo: 'Aprovar cadastro', icone: 'acao', permissao: 'editar', visivel: (r) => !r.arquivado && r.status === 'PENDENTE',
      confirmar: { titulo: 'Aprovar o cadastro?', texto: 'O prospeto passa a cliente ativo. A decisão não se altera.', rotulo: 'Aprovar' },
      executar: ({ registro, usuario, servicos, falhar }) => decidir('APROVADO', registro, usuario, servicos, falhar) },
    { chave: 'rejeitar', rotulo: 'Rejeitar cadastro', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => !r.arquivado && r.status === 'PENDENTE',
      confirmar: { titulo: 'Rejeitar o cadastro?', texto: 'O prospeto fica inativo. A decisão não se altera.', rotulo: 'Rejeitar' },
      executar: ({ registro, usuario, servicos, falhar }) => decidir('REJEITADO', registro, usuario, servicos, falhar) },
  ],
});

type Decidir = Parameters<NonNullable<NonNullable<typeof crmAprovacoesProspeccao.acoes>[number]['executar']>>[0];

function decidir(decisao: 'APROVADO' | 'REJEITADO', registro: Decidir['registro'], usuario: Decidir['usuario'], servicos: Decidir['servicos'], falhar: Decidir['falhar']) {
  if (registro.status !== 'PENDENTE') falhar(409, `Cadastro já decidido (${String(registro.status)}).`);
  const agora = new Date().toISOString();
  const motivo = decisao === 'REJEITADO' && !vazio(registro.motivo_rejeicao) ? String(registro.motivo_rejeicao).slice(0, MAX_MOTIVO) : null;
  const decidido = servicos.registros.atualizar(usuario, 'crm_aprovacoes_prospeccao', String(registro.id), {}, { porServico: true, definir: {
    status: decisao, aprovado_por_user_id: usuario.id, aprovado_por_nome: usuario.nome, aprovado_em: agora, motivo_rejeicao: motivo,
  } });
  servicos.registros.atualizar(usuario, 'crm_clientes', String(registro.cliente_id), {}, { porServico: true, definir: { status: decisao === 'APROVADO' ? 'ATIVO' : 'INATIVO' } });
  return decidido;
}
