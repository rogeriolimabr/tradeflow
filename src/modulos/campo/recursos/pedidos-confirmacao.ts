import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa, dataDeLuanda } from '../regras.js';

const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('EM_ANALISE', 'Em análise', 'azul'), op('APROVADO', 'Aprovado', 'verde'), op('REPROVADO', 'Recusado', 'vermelho')];
const PRIORIDADES = [op('BAIXA', 'Baixa', 'cinza'), op('NORMAL', 'Normal', 'azul'), op('ALTA', 'Alta', 'amarelo'), op('URGENTE', 'Urgente', 'vermelho')];
// Só o servidor mexe nestes campos (a decisão passa pelas ações aprovar/recusar).
const DECISAO = ['status', 'resolvido_por', 'resolvido_por_id', 'resolvido_em', 'nota_resolucao'];
const EM_ABERTO = ['PENDENTE', 'EM_ANALISE'];
const MIN_MOTIVO = 5;

/**
 * Pedidos de confirmação ao supervisor (réplica de ApprovalRequest do Base44, ecrã «Confirmações»): nascem pendentes;
 * só a supervisão decide, uma única vez. Recusar exige motivo escrito (≥ 5 caracteres). Quem decidiu e quando vêm do servidor.
 * O supervisor vê os pedidos que lhe são dirigidos ou sem destinatário; o gestor vê todos.
 */
export const pedidosConfirmacao = definirRecurso({
  nome: 'pedidos_confirmacao',
  rotulo: 'Confirmações do supervisor',
  singular: 'Pedido de confirmação',
  icone: 'checklist',
  campoTitulo: 'titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos que a equipa de campo envia ao supervisor (ponto, GPS, conquistas…). O supervisor aprova ou recusa com motivo.',
  campos: [
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'texto', max: 60, lista: true, filtro: true },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 1000 },
    { nome: 'ligado_tipo', rotulo: 'Registo ligado (tipo)', tipo: 'texto', max: 60 },
    { nome: 'ligado_id', rotulo: 'Registo ligado (id)', tipo: 'texto', max: 64 },
    { nome: 'ligado_nome', rotulo: 'Registo ligado (nome)', tipo: 'texto', max: 200 },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 120, lista: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da pessoa', tipo: 'texto', max: 200, lista: true },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: PRIORIDADES, padrao: 'NORMAL', filtro: true },
    { nome: 'supervisor_destinatario_nome', rotulo: 'Supervisor destinatário', tipo: 'texto', max: 200 },
    { nome: 'foto_url', rotulo: 'Foto', tipo: 'texto', max: 500 },
    { nome: 'gps_lat', rotulo: 'Latitude', tipo: 'numero', min: -90, max: 90 },
    { nome: 'gps_lng', rotulo: 'Longitude', tipo: 'numero', min: -180, max: 180 },
    { nome: 'gps_distancia_m', rotulo: 'Distância à loja (m)', tipo: 'numero', min: 0 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'motivo_decisao', rotulo: 'Motivo da decisão', tipo: 'texto', max: 500, ajuda: 'Obrigatório (mín. 5 caracteres) para recusar.' },
    { nome: 'resolvido_por', rotulo: 'Decidido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'resolvido_por_id', rotulo: 'Decidido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'resolvido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'nota_resolucao', rotulo: 'Nota da decisão', tipo: 'texto', max: 500, somenteLeitura: true },
  ],
  escopo: (r, ctx) => {
    if (!veEquipa(ctx.pode)) return escopoDoColaborador(r, ctx);
    if (ctx.pode('arquivar', 'pedidos_confirmacao')) return true; // gestão (matriz): visão global; o supervisor não tem 'arquivar'
    const dest = String(r.supervisor_destinatario_nome ?? '').trim();
    return dest === '' || dest === ctx.usuario.nome; // supervisor: os seus ou sem destinatário
  },
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_decidir', rotulo: 'Pedidos por decidir', teste: (r) => EM_ABERTO.includes(String(r.status)) }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros } = ctx;
      if (!atual) { // criação: nasce pendente, sem decisão; quem não vê a equipa só pede em seu nome
        const e = fixarColaborador(ctx);
        if (e) { erros.colaborador_id = e; return; }
        for (const k of [...DECISAO, 'motivo_decisao']) { valores[k] = null; final[k] = null; }
        valores.status = 'PENDENTE'; final.status = 'PENDENTE';
        return;
      }
      // edição: a decisão só sai das ações; o resto do pedido não muda depois de criado
      const livres = ['motivo_decisao'];
      for (const k of Object.keys(valores)) {
        if (livres.includes(k) && veEquipa(ctx.pode)) continue;
        valores[k] = atual[k] ?? null; final[k] = valores[k];
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pedido de confirmação não se arquiva.'); },
  },
  acoes: [
    { chave: 'aprovar', rotulo: 'Aprovar', icone: 'acao', permissao: 'editar', visivel: (r) => EM_ABERTO.includes(String(r.status)),
      confirmar: { titulo: 'Aprovar o pedido?', texto: 'A decisão fica registada e não se altera.', rotulo: 'Aprovar' },
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        if (!veEquipa(pode)) falhar(403, 'Só a supervisão decide.');
        if (!EM_ABERTO.includes(String(registro.status))) falhar(409, `Pedido já ${String(registro.status).toLowerCase()}. Não pode ser alterado.`);
        // Pedido ligado a uma presença (AtaPresenca): aprovar fecha o ponto com a hora do servidor (CONFIRMADO_SUPERVISOR)
        // e confirma o GPS, como no Base44. Ponto já fechado não impede a aprovação.
        if (['presencas', 'AtaPresenca'].includes(String(registro.ligado_tipo)) && !vazio(registro.ligado_id)) {
          const pres = servicos.registros.obter(usuario, 'presencas', String(registro.ligado_id));
          const agora = new Date();
          const hora = new Date(agora.getTime() + 3600000).toISOString().slice(11, 16);
          const mudar: Record<string, string | boolean> = {};
          if (vazio(pres.hora_saida)) {
            Object.assign(mudar, { hora_saida: hora, confirmacao_saida_explicita: true, justificacao_fecho: `CONFIRMADO_SUPERVISOR por ${usuario.nome}` });
            if (pres.data !== dataDeLuanda(agora)) delete mudar.hora_saida; // fecho de outro dia: não inventa hora de saída
          }
          if (!pres.gps_confirmado && pres.gps_status === 'SEM_GPS') mudar.gps_confirmado = true;
          if (Object.keys(mudar).length > 0) servicos.registros.atualizar(usuario, 'presencas', String(pres.id), mudar, { porServico: true });
        }
        return servicos.registros.atualizar(usuario, 'pedidos_confirmacao', String(registro.id), {}, { porServico: true, definir: {
          status: 'APROVADO', resolvido_por: usuario.nome, resolvido_por_id: usuario.id, resolvido_em: new Date().toISOString(), nota_resolucao: `Aprovado pelo supervisor ${usuario.nome}.`,
        } });
      } },
    { chave: 'recusar', rotulo: 'Recusar', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => EM_ABERTO.includes(String(r.status)),
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        if (!veEquipa(pode)) falhar(403, 'Só a supervisão decide.');
        if (!EM_ABERTO.includes(String(registro.status))) falhar(409, `Pedido já ${String(registro.status).toLowerCase()}. Não pode ser alterado.`);
        const motivo = vazio(registro.motivo_decisao) ? '' : String(registro.motivo_decisao).trim();
        if (motivo.length < MIN_MOTIVO) falhar(422, `Motivo escrito obrigatório para recusar (mínimo ${MIN_MOTIVO} caracteres).`);
        return servicos.registros.atualizar(usuario, 'pedidos_confirmacao', String(registro.id), {}, { porServico: true, definir: {
          status: 'REPROVADO', resolvido_por: usuario.nome, resolvido_por_id: usuario.id, resolvido_em: new Date().toISOString(), nota_resolucao: motivo,
        } });
      } },
  ],
});
