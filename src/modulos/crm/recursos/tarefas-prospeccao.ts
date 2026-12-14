import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { pode } from '../../../nucleo/permissoes.ts';
import { normalizarClassificacao } from '../tarefas-prospeccao.ts';

const ESTADOS = [op('PLANEADA', 'Planeada', 'cinza'), op('EM_ROTA', 'Em rota', 'azul'), op('CHECKIN', 'Check-in', 'amarelo'), op('CONCLUIDA', 'Concluída', 'verde'),
  op('REAGENDADA', 'Reagendada', 'cinza'), op('NAO_LOCALIZADA', 'Não localizada', 'vermelho'), op('CANCELADA', 'Cancelada', 'cinza')];
const CATEGORIAS = [op('MUITO_POSITIVO', 'Muito positivo', 'verde'), op('POSITIVO', 'Positivo', 'azul'), op('NEUTRO', 'Neutro', 'amarelo'), op('NEGATIVO', 'Negativo', 'vermelho'), op('SEM_INTERESSE', 'Sem interesse', 'cinza')];

/**
 * Tarefas de prospeção (réplica das visitas tipo PROSPECCAO de TarefasProspeccao/classificarVisitaOlive do Base44): uma visita a um
 * prospeto atribuída a um vendedor. Quem não vê tudo (`ver_todos`) só vê e cria as suas; o vendedor responsável e o nome do prospeto
 * vêm do servidor. Visita concluída sem resultado fica na lista de pendências (o Base44 só avisa; não bloqueia).
 */
export const crmTarefasProspeccao = definirRecurso({
  nome: 'crm_tarefas_prospeccao',
  rotulo: 'Tarefas de prospeção',
  singular: 'Tarefa de prospeção',
  icone: 'checklist',
  campoTitulo: 'cliente_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Visitas de prospeção atribuídas aos vendedores, com o resultado registado e a classificação por IA.',
  campos: [
    { nome: 'cliente_id', rotulo: 'Prospeto (cliente)', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do prospeto', tipo: 'texto', max: 120, somenteLeitura: true, lista: true, busca: true },
    { nome: 'vendedor_user_id', rotulo: 'Vendedor (utilizador)', tipo: 'texto', max: 64, lista: false, filtro: true, ajuda: 'Só quem vê todas as tarefas atribui a outro vendedor.' },
    { nome: 'vendedor_nome', rotulo: 'Vendedor', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'rota_id', rotulo: 'Rota', tipo: 'ref', ref: 'crm_rotas', filtro: true, ajuda: 'Paragem de uma rota: a data e o vendedor são os da rota.' },
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PLANEADA', lista: true, filtro: true },
    { nome: 'objetivo', rotulo: 'Objetivo', tipo: 'texto', max: 500 },
    { nome: 'resultado', rotulo: 'Resultado da visita', tipo: 'textoLongo', max: 2000 },
    { nome: 'proxima_acao', rotulo: 'Próxima ação', tipo: 'texto', max: 500 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 1000 },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
  ],
  escopo: (r, { usuario, pode: p }) => p('ver_todos', 'crm_tarefas_prospeccao') || r.vendedor_user_id === usuario.id,
  distribuicoes: [{ titulo: 'Tarefas por estado', campo: 'status' }],
  pendencias: [
    { chave: 'pendentes', rotulo: 'Visitas por executar', teste: (r) => ['PLANEADA', 'EM_ROTA', 'CHECKIN'].includes(String(r.status)) },
    { chave: 'sem_resultado', rotulo: 'Concluídas sem resultado', teste: (r) => r.status === 'CONCLUIDA' && vazio(r.resultado) },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | boolean | null) => { valores[k] = v; final[k] = v; };
      const verTodos = pode(usuario, 'ver_todos', 'crm_tarefas_prospeccao');
      if (atual) {
        if ('cliente_id' in valores && valores.cliente_id !== atual.cliente_id) erros.cliente_id = 'O prospeto da tarefa não muda.';
        if ('rota_id' in valores && (valores.rota_id ?? null) !== (atual.rota_id ?? null)) erros.rota_id = 'A rota da paragem não muda.';
        fixar('rota_id', atual.rota_id ? String(atual.rota_id) : null);
        fixar('cliente_id', String(atual.cliente_id)); fixar('cliente_nome', String(atual.cliente_nome ?? '')); fixar('is_teste', Boolean(atual.is_teste));
        if (!verTodos && atual.vendedor_user_id !== usuario.id) falhar(403, 'Visita fora da carteira.');
        // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
        if ('vendedor_user_id' in valores && valores.vendedor_user_id !== atual.vendedor_user_id && !verTodos) erros.vendedor_user_id = 'Só quem vê todas as tarefas muda o vendedor.';
        if (erros.vendedor_user_id) return;
      } else {
        const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('crm_clientes', String(final.cliente_id));
        if (!cliente) return falhar(422, 'Prospeto (cliente) inexistente.');
        if (String(cliente.empresa_id ?? '') !== String(final.empresa_id ?? cliente.empresa_id)) return falhar(403, 'O prospeto é de outra empresa.');
        fixar('cliente_nome', String(cliente.nome ?? ''));
        fixar('is_teste', false);
        if (!vazio(final.rota_id)) {
          const rota = servicos.store.obter('crm_rotas', String(final.rota_id));
          if (!rota || rota.empresa_id !== cliente.empresa_id) return falhar(404, 'Rota não encontrada.');
          if (rota.status_execucao === 'CONCLUIDA') return falhar(409, 'Rota concluída: não aceita novas paragens.');
          if (!pode(usuario, 'ver_todos', 'crm_rotas') && rota.vendedor_user_id !== usuario.id) return falhar(403, 'Rota fora da carteira atribuída.');
          if (!vazio(final.data) && final.data !== rota.data) { erros.data = 'A data da paragem é a da rota.'; return; }
          fixar('data', String(rota.data));
          if (vazio(final.vendedor_user_id)) fixar('vendedor_user_id', String(rota.vendedor_user_id ?? usuario.id));
          // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
          else if (final.vendedor_user_id !== rota.vendedor_user_id) { erros.vendedor_user_id = 'O vendedor da paragem é o da rota.'; return; }
          const noMesmoDia = servicos.store.todos('crm_tarefas_prospeccao').find((t) => t.empresa_id === cliente.empresa_id && !t.arquivado && t.cliente_id === cliente.id && t.data === rota.data
            && ['PLANEADA', 'EM_ROTA', 'CHECKIN'].includes(String(t.status)) && (t.rota_id ?? '') !== String(rota.id));
          if (noMesmoDia) return falhar(409, 'Prospeto com visita ativa nesta data' + (noMesmoDia.rota_id ? ' noutra rota.' : '.'));
          if (servicos.store.todos('crm_tarefas_prospeccao').some((t) => !t.arquivado && t.rota_id === rota.id && t.cliente_id === cliente.id)) return falhar(409, 'Prospeto repetido na rota.');
        }
        if (vazio(final.vendedor_user_id)) fixar('vendedor_user_id', usuario.id);
        // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
        else if (!verTodos && final.vendedor_user_id !== usuario.id) { erros.vendedor_user_id = 'Só quem vê todas as tarefas atribui a outro vendedor.'; return; }
      }
      const vendedor = String(final.vendedor_user_id ?? '');
      if (vendedor === usuario.id) fixar('vendedor_nome', usuario.nome ?? null);
      else {
        const u = servicos.store.obter('usuarios', vendedor);
        // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
        if (!u || (usuario.empresa_id && u.empresa_id !== usuario.empresa_id) || !u.ativo) { erros.vendedor_user_id = 'Vendedor inexistente, inativo ou de outra empresa.'; return; }
        fixar('vendedor_nome', String(u.nome ?? ''));
      }
    },
  },
});

/**
 * Classificação IA de uma visita (réplica de ClassificacaoVisita/classificarVisitaOlive): uma por tarefa (reclassificar substitui).
 * Categoria, score, resumo e ações passam sempre por normalizarClassificacao; quem classificou e quando são do servidor.
 */
export const crmClassificacoesVisita = definirRecurso({
  nome: 'crm_classificacoes_visita',
  rotulo: 'Classificações de visitas',
  singular: 'Classificação de visita',
  icone: 'checklist',
  campoTitulo: 'cliente_nome',
  ordemPadrao: '-classificada_em',
  descricao: 'Categoria, score, resumo e ações sugeridas para cada visita de prospeção.',
  campos: [
    { nome: 'tarefa_id', rotulo: 'Tarefa de prospeção', tipo: 'ref', ref: 'crm_tarefas_prospeccao', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Prospeto', tipo: 'ref', ref: 'crm_clientes', somenteLeitura: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do prospeto', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'vendedor_user_id', rotulo: 'Vendedor (utilizador)', tipo: 'texto', max: 64, somenteLeitura: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'enum', opcoes: CATEGORIAS, padrao: 'NEUTRO', lista: true, filtro: true },
    { nome: 'score', rotulo: 'Score (0–100)', tipo: 'inteiro', lista: true, ajuda: 'Limitado a 0–100 pelo servidor.' },
    { nome: 'resumo', rotulo: 'Resumo', tipo: 'textoLongo', max: 1000 },
    { nome: 'acoes_json', rotulo: 'Ações sugeridas (JSON)', tipo: 'textoLongo', max: 4000 },
    { nome: 'classificada_por', rotulo: 'Classificada por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'classificada_em', rotulo: 'Classificada em', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
  ],
  unicos: [['tarefa_id']],
  escopo: (r, { usuario, pode: p }) => p('ver_todos', 'crm_tarefas_prospeccao') || r.vendedor_user_id === usuario.id,
  distribuicoes: [{ titulo: 'Visitas por categoria', campo: 'categoria' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'tarefa_id' in valores && valores.tarefa_id !== atual.tarefa_id) { erros.tarefa_id = 'A tarefa classificada não muda.'; return; }
      const tarefa = vazio(final.tarefa_id) ? null : servicos.store.obter('crm_tarefas_prospeccao', String(final.tarefa_id));
      if (!tarefa) return falhar(404, 'Visita não encontrada.');
      if (usuario.empresa_id && tarefa.empresa_id !== usuario.empresa_id) return falhar(403, 'Visita fora da empresa.');
      if (!pode(usuario, 'ver_todos', 'crm_tarefas_prospeccao') && tarefa.vendedor_user_id !== usuario.id) return falhar(403, 'Visita fora da carteira.');
      let c;
      try {
        c = normalizarClassificacao({ categoria: final.categoria, score: final.score, resumo: final.resumo, acoes: parseAcoes(final.acoes_json) });
      } catch { erros.acoes_json = 'As ações sugeridas não são um JSON válido.'; return; }
      fixar('categoria', c.categoria); fixar('score', c.score); fixar('resumo', c.resumo); fixar('acoes_json', JSON.stringify(c.acoes).slice(0, 4000));
      fixar('cliente_id', String(tarefa.cliente_id)); fixar('cliente_nome', String(tarefa.cliente_nome ?? ''));
      fixar('vendedor_user_id', String(tarefa.vendedor_user_id ?? ''));
      fixar('classificada_por', usuario.id); fixar('classificada_em', new Date().toISOString()); fixar('is_teste', Boolean(tarefa.is_teste));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma classificação não se arquiva: reclassifique a visita.'); },
  },
});

function parseAcoes(texto: unknown): unknown { // tipo-unknown: JSON ainda não validado
  if (vazio(texto)) return [];
  return JSON.parse(String(texto));
}
