import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';

const TIPOS = [op('CHECKIN_FORA_HORARIO', 'Check-in fora do horário', 'amarelo'), op('SAIDA_ANTECIPADA', 'Saída antecipada', 'azul')];
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('APROVADO', 'Aprovado', 'verde'), op('RECUSADO', 'Recusado', 'vermelho')];
// Só o servidor mexe nestes campos (a decisão passa pelas ações aprovar/recusar).
const DECISAO = ['status', 'decidido_por_id', 'decidido_por_nome', 'decidido_em', 'motivo_decisao'];

/**
 * Autorizações de check-in fora do horário e de saída antecipada (réplica de AutorizacaoCheckinCampo / presencaAcao do Base44):
 * a pessoa pede, nasce PENDENTE; só a supervisão decide, uma única vez; recusar exige motivo. A saída antecipada exige a presença
 * (visita) e a justificação. Um só pedido pendente por ação, pessoa, dia e tipo. Quem decidiu e quando vêm do servidor.
 */
export const autorizacoesCheckin = definirRecurso({
  nome: 'autorizacoes_checkin',
  rotulo: 'Autorizações de check-in',
  singular: 'Autorização de check-in',
  icone: 'checklist',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de check-in fora da janela e de saída antes da hora de largar. A supervisão aprova ou recusa.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'CHECKIN_FORA_HORARIO', lista: true, filtro: true },
    { nome: 'visita_id', rotulo: 'Presença (saída antecipada)', tipo: 'texto', max: 64 },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da pessoa', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ponto', rotulo: 'Ponto', tipo: 'texto', max: 200 },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'hora_tentativa', rotulo: 'Hora da tentativa', tipo: 'texto', max: 8 },
    { nome: 'janela_esperada', rotulo: 'Janela esperada', tipo: 'texto', max: 30 },
    { nome: 'horario_largar', rotulo: 'Hora de largar', tipo: 'texto', max: 8 },
    { nome: 'motivo', rotulo: 'Justificação', tipo: 'texto', max: 500 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'decidido_por_id', rotulo: 'Decidido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'decidido_por_nome', rotulo: 'Decidido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'decidido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_decisao', rotulo: 'Motivo da decisão', tipo: 'texto', max: 1000, ajuda: 'Obrigatório para recusar.' },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_decidir', rotulo: 'Autorizações por decidir', teste: (r) => r.status === 'PENDENTE' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      if (atual) { // depois de criado só a decisão (pelas ações) muda; o pedido fica como foi feito
        for (const k of Object.keys(valores)) {
          if (k === 'motivo_decisao' && veEquipa(ctx.pode) && atual.status === 'PENDENTE') continue;
          valores[k] = atual[k] ?? null; final[k] = valores[k];
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      for (const k of DECISAO) { valores[k] = null; final[k] = null; }
      valores.status = 'PENDENTE'; final.status = 'PENDENTE';
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      valores.acao_nome = String(acao.nome ?? ''); final.acao_nome = valores.acao_nome;
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      valores.colaborador_nome = String(pessoa.nome ?? ''); final.colaborador_nome = valores.colaborador_nome;
      if (final.tipo === 'SAIDA_ANTECIPADA') {
        if (vazio(final.visita_id)) erros.visita_id = 'A saída antecipada exige a presença em causa.';
        if (vazio(final.motivo) || String(final.motivo).trim() === '') erros.motivo = 'Justifique a saída antecipada.';
      } else { valores.visita_id = null; final.visita_id = null; }
      if (Object.keys(erros).length) return;
      const repetido = servicos.store.todos('autorizacoes_checkin').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.status === 'PENDENTE'
        && r.acao_id === final.acao_id && r.colaborador_id === final.colaborador_id && r.data === final.data && r.tipo === final.tipo);
      if (repetido) erros.data = 'Já existe um pedido pendente desta pessoa, neste dia e do mesmo tipo.';
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma autorização não se arquiva.'); },
  },
  acoes: [
    { chave: 'aprovar', rotulo: 'Aprovar', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'PENDENTE',
      confirmar: { titulo: 'Aprovar o pedido?', texto: 'A decisão fica registada e não se altera.', rotulo: 'Aprovar' },
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        if (!veEquipa(pode)) falhar(403, 'Sem permissão para autorizar check-in.');
        if (registro.status !== 'PENDENTE') falhar(409, 'Este pedido já foi decidido.');
        const agora = new Date().toISOString();
        const r = servicos.registros.atualizar(usuario, 'autorizacoes_checkin', String(registro.id), {}, { porServico: true, definir: {
          status: 'APROVADO', decidido_por_id: usuario.id, decidido_por_nome: usuario.nome, decidido_em: agora, motivo_decisao: null,
        } });
        // Saída antecipada aprovada: fecha a presença em causa (presencaAcao do Base44), se ainda estiver aberta e for da mesma pessoa.
        if (registro.tipo === 'SAIDA_ANTECIPADA' && !vazio(registro.visita_id)) {
          const v = servicos.store.todos('presencas_acao').find((p) => !p.arquivado && p.empresa_id === usuario.empresa_id && p.id === registro.visita_id);
          if (v && v.status === 'CHECKIN' && v.colaborador_id === registro.colaborador_id) {
            servicos.registros.atualizar(usuario, 'presencas_acao', String(v.id), {}, { porServico: true, definir: {
              status: 'SAIDA_ANTECIPADA', saida_antecipada: true, checkout_em: agora, motivo_saida: registro.motivo ?? null,
              autorizado_por_id: usuario.id, autorizado_por_nome: usuario.nome, autorizado_em: agora,
            } });
          }
        }
        return r;
      } },
    { chave: 'recusar', rotulo: 'Recusar', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => r.status === 'PENDENTE',
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        if (!veEquipa(pode)) falhar(403, 'Sem permissão para autorizar check-in.');
        if (registro.status !== 'PENDENTE') falhar(409, 'Este pedido já foi decidido.');
        const motivo = vazio(registro.motivo_decisao) ? '' : String(registro.motivo_decisao).trim();
        if (!motivo) falhar(422, 'Motivo obrigatório.');
        return servicos.registros.atualizar(usuario, 'autorizacoes_checkin', String(registro.id), {}, { porServico: true, definir: {
          status: 'RECUSADO', decidido_por_id: usuario.id, decidido_por_nome: usuario.nome, decidido_em: new Date().toISOString(), motivo_decisao: motivo,
        } });
      } },
  ],
});
