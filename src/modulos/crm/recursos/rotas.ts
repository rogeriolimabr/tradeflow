import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { pode } from '../../../nucleo/permissoes.ts';

const MODALIDADES = [op('VISITA_CLIENTES', 'Visita a clientes', 'azul'), op('PROSPECCAO', 'Prospeção', 'verde'), op('MISTA', 'Mista', 'amarelo')];
const EXECUCAO = [op('PLANEADA', 'Planeada', 'cinza'), op('INICIADA', 'Iniciada', 'azul'), op('CONCLUIDA', 'Concluída', 'verde')];
const FIXOS = ['codigo', 'status_execucao', 'iniciada_em', 'concluida_em', 'is_teste', 'vendedor_nome'];
const LOCALIZACAO_INICIO = ['iniciada_lat', 'iniciada_lng', 'iniciada_precisao'];

/**
 * Rotas de visita e prospeção (réplica de Rota/rotaOlive do Base44). Código ROTA-NNNNNN, estado de execução, ambiente e nome do
 * vendedor vêm do servidor; só `ver_todos` atribui a outro vendedor (ativo, da empresa); quem não vê tudo só vê as suas; o
 * `request_id` evita duplicar o reenvio. A execução só avança por ações: iniciar (idempotente) e concluir (só depois de iniciar).
 */
export const crmRotas = definirRecurso({
  nome: 'crm_rotas',
  rotulo: 'Rotas',
  singular: 'Rota',
  icone: 'mapa',
  campoTitulo: 'nome',
  ordemPadrao: '-data',
  descricao: 'Rotas de visita a clientes e de prospeção, atribuídas aos vendedores.',
  campos: [
    { nome: 'codigo', rotulo: 'Código', tipo: 'texto', max: 20, somenteLeitura: true, lista: true, busca: true },
    { nome: 'nome', rotulo: 'Nome da rota', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'modalidade', rotulo: 'Modalidade', tipo: 'enum', opcoes: MODALIDADES, padrao: 'VISITA_CLIENTES', lista: true, filtro: true },
    { nome: 'vendedor_user_id', rotulo: 'Responsável (utilizador)', tipo: 'texto', max: 64, filtro: true, ajuda: 'Só quem vê todas as rotas atribui a outra pessoa.' },
    { nome: 'vendedor_nome', rotulo: 'Responsável', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'status_execucao', rotulo: 'Execução', tipo: 'enum', opcoes: EXECUCAO, padrao: 'PLANEADA', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 80 },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 80 },
    { nome: 'bairro', rotulo: 'Bairro', tipo: 'texto', max: 120 },
    { nome: 'endereco_referencia', rotulo: 'Endereço de referência', tipo: 'texto', max: 300 },
    { nome: 'objetivo_estabelecimentos', rotulo: 'Objetivo de estabelecimentos', tipo: 'inteiro', min: 0, max: 999, padrao: 0 },
    { nome: 'objetivo_prospeccao', rotulo: 'Objetivo da prospeção', tipo: 'textoLongo', max: 1000 },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 2000 },
    { nome: 'iniciada_em', rotulo: 'Iniciada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'concluida_em', rotulo: 'Concluída em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'iniciada_lat', rotulo: 'Latitude ao iniciar', tipo: 'coordenada', min: -90, max: 90, somenteLeitura: true },
    { nome: 'iniciada_lng', rotulo: 'Longitude ao iniciar', tipo: 'coordenada', min: -180, max: 180, somenteLeitura: true },
    { nome: 'iniciada_precisao', rotulo: 'Precisão ao iniciar (m)', tipo: 'numero', min: 0, somenteLeitura: true },
    { nome: 'request_id', rotulo: 'Identificador do pedido', tipo: 'texto', obrigatorio: true, max: 80, ajuda: 'Evita duplicar a rota ao reenviar.' },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
  ],
  escopo: (r, { usuario, pode: p }) => p('ver_todos', 'crm_rotas') || r.vendedor_user_id === usuario.id,
  distribuicoes: [{ titulo: 'Rotas por execução', campo: 'status_execucao' }],
  pendencias: [
    { chave: 'por_iniciar', rotulo: 'Por iniciar', teste: (r) => r.status_execucao === 'PLANEADA' },
    { chave: 'em_curso', rotulo: 'Em curso', teste: (r) => r.status_execucao === 'INICIADA' },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      const verTodos = pode(usuario, 'ver_todos', 'crm_rotas');
      const nome = String(final.nome ?? '').trim();
      if (nome.length < 3) erros.nome = 'O nome da rota tem pelo menos 3 caracteres.';
      else fixar('nome', nome);
      if (vazio(final.data)) erros.data = 'Indique a data da rota.';
      const temLat = !vazio(final.latitude); const temLng = !vazio(final.longitude);
      if (temLat !== temLng) erros.latitude = 'Indique latitude e longitude juntas.';
      const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
      if (atual) {
        if (!verTodos && atual.vendedor_user_id !== usuario.id) falhar(403, 'Rota fora da carteira atribuída.');
        for (const k of FIXOS) if (k in valores) fixar(k, k === 'is_teste' ? Boolean(atual[k]) : String(atual[k] ?? '') || null);
        for (const k of LOCALIZACAO_INICIO) if (k in valores) fixar(k, atual[k] === null || atual[k] === undefined ? null : Number(atual[k]));
        fixar('request_id', String(atual.request_id));
        if (atual.status_execucao === 'CONCLUIDA') falhar(409, 'Rota concluída: não se altera.');
        if (atual.status_execucao === 'INICIADA' && (final.data !== atual.data || final.vendedor_user_id !== atual.vendedor_user_id)) {
          erros.data = 'Rota já iniciada: a data e o responsável não mudam.';
        }
        const executadas = servicos.store.todos('crm_tarefas_prospeccao').some((t) => !t.arquivado && t.rota_id === atual.id && ['CHECKIN', 'CONCLUIDA'].includes(String(t.status)));
        if (executadas && (final.data !== atual.data || final.vendedor_user_id !== atual.vendedor_user_id)) erros.data = 'Existem visitas já executadas nesta rota: a data e o responsável não mudam.';
        // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
        if (final.vendedor_user_id !== atual.vendedor_user_id && !verTodos) erros.vendedor_user_id = 'Só quem vê todas as rotas muda o responsável.';
      } else {
        if (servicos.store.todos('crm_rotas').some((r) => r.empresa_id === empresa && r.request_id === final.request_id)) erros.request_id = 'Esta rota já foi registada.';
        if (vazio(final.vendedor_user_id)) fixar('vendedor_user_id', usuario.id);
        // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
        else if (final.vendedor_user_id !== usuario.id && !verTodos) erros.vendedor_user_id = 'Só quem vê todas as rotas atribui a outra pessoa.';
        const maior = servicos.store.todos('crm_rotas').filter((r) => r.empresa_id === empresa).reduce((a, r) => Math.max(a, Number(String(r.codigo).slice(5)) || 0), 0);
        fixar('codigo', `ROTA-${String(maior + 1).padStart(6, '0')}`);
        fixar('status_execucao', 'PLANEADA'); fixar('iniciada_em', null); fixar('concluida_em', null); fixar('iniciada_lat', null); fixar('iniciada_lng', null); fixar('iniciada_precisao', null); fixar('is_teste', false);
      }
      if (erros.vendedor_user_id) return;
      const responsavel = String(final.vendedor_user_id ?? '');
      if (responsavel === usuario.id) fixar('vendedor_nome', usuario.nome ?? null);
      else {
        const u = servicos.store.obter('usuarios', responsavel);
        // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_username — nome de campo (vendedor_user_id), não credencial
        if (!u || (usuario.empresa_id && u.empresa_id !== usuario.empresa_id) || !u.ativo) { erros.vendedor_user_id = 'Responsável inexistente, inativo ou de outra empresa.'; return; }
        fixar('vendedor_nome', String(u.nome ?? ''));
      }
    },
    antesDeArquivar({ atual, falhar }) {
      if (atual?.status_execucao !== 'PLANEADA') falhar(422, 'Uma rota iniciada ou concluída não se arquiva.');
    },
  },
  acoes: [
    { chave: 'iniciar', rotulo: 'Iniciar rota', icone: 'acao', permissao: 'editar', visivel: (r) => !r.arquivado && r.status_execucao === 'PLANEADA',
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (registro.status_execucao === 'CONCLUIDA') falhar(409, 'Rota já concluída.');
        if (registro.status_execucao === 'INICIADA') return registro;
        return servicos.registros.atualizar(usuario, 'crm_rotas', String(registro.id), {}, { porServico: true, definir: { status_execucao: 'INICIADA', iniciada_em: new Date().toISOString() } });
      } },
    { chave: 'concluir', rotulo: 'Concluir rota', icone: 'acao', permissao: 'editar', visivel: (r) => !r.arquivado && r.status_execucao === 'INICIADA',
      confirmar: { titulo: 'Concluir a rota?', texto: 'Terminar a execução não significa que os objetivos foram atingidos.', rotulo: 'Concluir' },
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (registro.status_execucao === 'CONCLUIDA') return registro;
        if (registro.status_execucao !== 'INICIADA') falhar(409, 'Inicie a rota antes de concluir.');
        return servicos.registros.atualizar(usuario, 'crm_rotas', String(registro.id), {}, { porServico: true, definir: { status_execucao: 'CONCLUIDA', concluida_em: new Date().toISOString() } });
      } },
  ],
});
