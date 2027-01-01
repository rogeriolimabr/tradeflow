import type { DefAcao, Servicos, Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa, dataDeLuanda } from '../regras.js';
import { avaliarCheckin, janelaDoDia } from '../horario-dia.ts';
import { erroPontoDoCheckin } from '../pontos-acao.ts';
import { listaDeTextosJson, passoVisivel, pendenciasDoRoteiro, pendenciasAGravar, feedbackConsumidorObrigatorio, ID_FEEDBACK_CONSUMIDOR, TITULO_FEEDBACK_CONSUMIDOR } from '../itens-roteiro.ts';
import { regraDaAcao } from '../regras-pontuacao.ts';
import { chaveCheckin, chaveCheckout, chaveDiaCompleto, chaveSubstituicao, diaCompleto, estornosDoCheckout, pontosCheckin, pontosCheckout, pontual } from '../pontos-presenca.ts';
import { erroForcarFecho, erroHoraCheckout, erroFecharDiaAnterior, erroReverterCheckout, erroMotivoSaida, erroDecidirPresenca, erroAnexarFotoCheckin, origemFotoCheckin, estadoCheckout } from '../presenca-acao.ts';

// Passos obrigatórios do roteiro visíveis à pessoa e os que ela já concluiu nesta ação (uma só leitura para o bónus de dia completo e para o fecho de véspera).
function passosDoRoteiro(servicos: Servicos, registro: Record<string, Valor>, comFeedback = false): { obrigatorios: Array<{ id: string; titulo: string }>; concluidos: Set<string> } {
  const colab = String(registro.colaborador_id); const acaoId = String(registro.acao_id);
  const pessoa = servicos.store.todos('colaboradores').find((c) => c.id === colab);
  const obrigatorios = servicos.store.todos('itens_roteiro_acao').filter((i) => !i.arquivado && i.empresa_id === registro.empresa_id && i.acao_id === acaoId && (i.obrigatorio === true || i.obrigatorio === 1)
    && passoVisivel(listaDeTextosJson(typeof i.publico === 'string' ? i.publico : null) ?? [], pessoa ? String(pessoa.funcao ?? '') : null)).map((i) => ({ id: String(i.id), titulo: String(i.titulo ?? '') }));
  const concluidos = new Set(servicos.store.todos('execucoes_roteiro_campo').filter((x) => !x.arquivado && x.empresa_id === registro.empresa_id && x.acao_id === acaoId && x.colaborador_id === colab && (x.concluido === true || x.concluido === 1)).map((x) => String(x.roteiro_item_id)));
  // Feedback do consumidor (regra do dono 07/12/2026): com a ação a exigi-lo, conta como passo obrigatório nas pendências (nunca bloqueia o check-out).
  if (comFeedback) {
    const acao = servicos.store.todos('acoes_campo').find((a) => String(a.id) === acaoId && a.empresa_id === registro.empresa_id);
    if (feedbackConsumidorObrigatorio(acao?.pesquisa_consumidor_obrigatoria)) {
      obrigatorios.push({ id: ID_FEEDBACK_CONSUMIDOR, titulo: TITULO_FEEDBACK_CONSUMIDOR });
      if (servicos.store.todos('pesquisas_consumidor').some((x) => !x.arquivado && x.empresa_id === registro.empresa_id && x.acao_id === acaoId && x.colaborador_id === colab && x.data === registro.data)) concluidos.add(ID_FEEDBACK_CONSUMIDOR);
    }
  }
  return { obrigatorios, concluidos };
}

const ESTADOS = [op('CHECKIN', 'Em visita', 'azul'), op('CONCLUIDO', 'Concluído', 'verde'), op('SAIU_SEM_CONCLUIR', 'Saiu sem concluir', 'amarelo'), op('INCOMPLETO', 'Incompleto', 'vermelho'), op('SAIDA_ANTECIPADA', 'Saída antecipada', 'roxo'), op('PENDENTE_APROVACAO', 'Por aprovar', 'amarelo'), op('APROVADO', 'Aprovada', 'verde'), op('CONTESTADO', 'Contestada', 'vermelho')];
// Só o servidor mexe nestes campos.
const SO_SERVIDOR = ['acao_nome', 'colaborador_nome', 'status', 'checkin_em', 'checkout_em', 'checkout_com_pendencias', 'saida_antecipada',
  'autorizado_por_id', 'autorizado_por_nome', 'autorizado_em', 'forcado_por_id', 'forcado_por_nome', 'forcado_em',
  'checkout_revertido', 'checkout_revertido_motivo', 'checkout_revertido_por_id', 'checkout_revertido_por_nome', 'checkout_revertido_em', 'checkout_original_em', 'checkout_original_status', 'fechado_no_dia_seguinte', 'fechado_no_dia_seguinte_em',
  'aprovado_por_id', 'aprovado_por_nome', 'aprovado_em', 'motivo_contestacao', 'foto_checkin_em',
  'ponto_regularizado', 'regularizado_de_visita_id', 'regularizado_por_id', 'regularizado_por_nome', 'regularizado_em'];
// Depois do check-in só estes campos se escrevem (para as ações usarem), e só enquanto a visita está aberta.
const EDITAVEIS = ['motivo_saida', 'pendencias_checkout', 'justificativa_fecho', 'checkout_lat', 'checkout_lng', 'request_id_checkout'];

/** Check-out normal ou «sair mesmo assim» (com pendências): nunca bloqueado por hora, passos ou foto (decisão do dono, 27/11 e 03/12/2026). */
function fecharVisita(chave: string, rotulo: string, comPendencias: boolean): DefAcao {
  return {
    chave, rotulo, icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'CHECKIN',
    executar: ({ registro, usuario, servicos, falhar }) => {
      if (registro.status !== 'CHECKIN') falhar(409, 'A visita já está fechada.');
      const agora = new Date().toISOString();
      const erro = erroHoraCheckout(String(registro.checkin_em ?? ''), agora);
      if (erro) falhar(409, erro);
      // A flag lê-se do armazém, não do escopo de quem sai: uma ação arquivada ou fora do escopo não dispensa a aprovação (#222).
      const acao = servicos.store.todos('acoes_campo').find((a) => String(a.id) === String(registro.acao_id) && a.empresa_id === registro.empresa_id);
      if (!acao) return falhar(409, 'A ação desta presença já não existe.');
      const exigeAprovacao = acao.exige_aprovacao_presenca === true || acao.exige_aprovacao_presenca === 1;
      return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: {
        status: estadoCheckout({ forcar: false, comPendencias, exigeAprovacao }), checkout_em: agora, checkout_com_pendencias: comPendencias,
      } });
    },
  };
}

/**
 * Presença por ação (réplica de RegistroPresencaAcao / presencaAcao do Base44): uma por ação, pessoa e dia; só quem tem vínculo ATIVO
 * à ação faz check-in; hora, estado e nomes vêm do servidor. O check-out nunca é bloqueado: concluído, «sair mesmo assim» com
 * pendências (SAIU_SEM_CONCLUIR) ou sair sem concluir com motivo; só a supervisão força o fecho (INCOMPLETO, com justificação).
 */
export const presencasAcao = definirRecurso({
  nome: 'presencas_acao',
  rotulo: 'Presenças nas ações',
  singular: 'Presença na ação',
  icone: 'relogio',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Check-in e check-out de cada pessoa em cada ação, com GPS. A saída antecipada fecha-se ao ser autorizada.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da pessoa', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ponto', rotulo: 'Ponto', tipo: 'texto', max: 200 },
    { nome: 'acao_ponto_id', rotulo: 'Ponto da ação', tipo: 'ref', ref: 'acao_pontos', filtro: true, ajuda: 'Opcional: em que ponto da ação foi o check-in.' },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'CHECKIN', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'checkin_em', rotulo: 'Check-in', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'checkin_lat', rotulo: 'Latitude do check-in', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'checkin_lng', rotulo: 'Longitude do check-in', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'request_id_checkin', rotulo: 'Pedido do check-in', tipo: 'texto', max: 120 },
    { nome: 'checkout_em', rotulo: 'Check-out', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'checkout_lat', rotulo: 'Latitude do check-out', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'checkout_lng', rotulo: 'Longitude do check-out', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'request_id_checkout', rotulo: 'Pedido do check-out', tipo: 'texto', max: 120 },
    { nome: 'checkout_com_pendencias', rotulo: 'Check-out com pendências', tipo: 'booleano', somenteLeitura: true, filtro: true },
    { nome: 'pendencias_checkout', rotulo: 'Pendências no check-out', tipo: 'texto', max: 1000, ajuda: 'O que faltava ao sair (passos obrigatórios, foto de evidência).' },
    { nome: 'motivo_saida', rotulo: 'Motivo da saída', tipo: 'texto', max: 1000 },
    { nome: 'saida_antecipada', rotulo: 'Saída antecipada', tipo: 'booleano', somenteLeitura: true },
    { nome: 'autorizado_por_id', rotulo: 'Autorizada por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'autorizado_em', rotulo: 'Autorizada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'autorizado_por_nome', rotulo: 'Autorizada por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'forcado_por_id', rotulo: 'Fecho forçado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'forcado_em', rotulo: 'Fecho forçado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'forcado_por_nome', rotulo: 'Fecho forçado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'justificativa_fecho', rotulo: 'Justificação do fecho', tipo: 'texto', max: 1000 },
    { nome: 'checkout_revertido', rotulo: 'Check-out revertido', tipo: 'booleano', somenteLeitura: true, filtro: true },
    { nome: 'fechado_no_dia_seguinte', rotulo: 'Fechada no dia seguinte', tipo: 'booleano', somenteLeitura: true, filtro: true },
    { nome: 'fechado_no_dia_seguinte_em', rotulo: 'Fechada no dia seguinte em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'foto_checkin_uri', rotulo: 'Foto do check-in', tipo: 'imagem', ajuda: 'Se não houver foto agora, marque «foto pendente» e anexe depois.' },
    { nome: 'foto_checkin_em', rotulo: 'Foto tirada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'foto_checkin_origem', rotulo: 'Origem da foto', tipo: 'enum', opcoes: [op('CAMARA_DIRETA', 'Câmara', 'verde'), op('OFFLINE', 'Offline', 'amarelo'), op('SEM_FOTO_FALHA', 'Sem foto (falha)', 'vermelho')], filtro: true },
    { nome: 'foto_checkin_pendente', rotulo: 'Foto pendente', tipo: 'booleano', padrao: false, filtro: true },
    { nome: 'motivo_sem_foto', rotulo: 'Motivo de não haver foto', tipo: 'texto', max: 500 },
    { nome: 'ponto_regularizado', rotulo: 'Ponto regularizado', tipo: 'booleano', somenteLeitura: true, filtro: true, ajuda: 'Criado pela supervisão a partir do diário do dia.' },
    { nome: 'regularizado_de_visita_id', rotulo: 'Visita de origem', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'regularizado_por_id', rotulo: 'Regularizado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'regularizado_por_nome', rotulo: 'Regularizado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'regularizado_em', rotulo: 'Regularizado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_decisao', rotulo: 'Motivo da contestação', tipo: 'texto', max: 1000, ajuda: 'Preencha antes de contestar.' },
    { nome: 'aprovado_por_id', rotulo: 'Decidida por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'aprovado_por_nome', rotulo: 'Decidida por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'aprovado_em', rotulo: 'Decidida em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_contestacao', rotulo: 'Motivo registado da contestação', tipo: 'texto', max: 1000, somenteLeitura: true },
    { nome: 'motivo_reversao', rotulo: 'Motivo da reversão', tipo: 'texto', max: 1000, ajuda: 'Preencha antes de reverter (mínimo 5 letras).' },
    { nome: 'checkout_revertido_motivo', rotulo: 'Motivo registado da reversão', tipo: 'texto', max: 1000, somenteLeitura: true },
    { nome: 'checkout_revertido_por_id', rotulo: 'Revertido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'checkout_revertido_por_nome', rotulo: 'Revertido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'checkout_revertido_em', rotulo: 'Revertido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'checkout_original_em', rotulo: 'Check-out original', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'checkout_original_status', rotulo: 'Estado original', tipo: 'texto', max: 40, somenteLeitura: true },
  ],
  unicos: [['acao_id', 'colaborador_id', 'data']],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Presenças por estado', campo: 'status' }],
  pendencias: [{ chave: 'com_pendencias', rotulo: 'Check-outs com pendências', teste: (r) => r.checkout_com_pendencias === true || r.checkout_com_pendencias === 1 }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (atual) { // depois do check-in só os campos de apoio mudam, e só com a visita aberta
        for (const k of Object.keys(valores)) {
          if ((k === 'motivo_reversao' || k === 'motivo_decisao') && veEquipa(pode)) continue; // a supervisão escreve o motivo numa visita já fechada
          if (k === 'foto_checkin_uri' && (atual.foto_checkin_pendente === true || atual.foto_checkin_pendente === 1)) continue; // só se anexa a foto pendente
          if (EDITAVEIS.includes(k) && atual.status === 'CHECKIN' && (k !== 'justificativa_fecho' || veEquipa(pode))) continue;
          fixar(k, atual[k] ?? null);
        }
        return;
      }
      if (ctx.definir.ponto_regularizado === true) { // só o serviço (ação regularizar_ponto do diário) define isto: os dados vêm da visita, sem janela nem vínculo
        for (const k of SO_SERVIDOR) if (!(k in ctx.definir)) fixar(k, null);
        fixar('foto_checkin_pendente', false); fixar('checkout_com_pendencias', false); fixar('saida_antecipada', false); fixar('checkout_revertido', false); fixar('fechado_no_dia_seguinte', false);
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      const hoje = dataDeLuanda();
      const vinculo = servicos.store.todos('alocacoes_acao').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id
        && r.pessoa_id === final.colaborador_id && r.status === 'ATIVA' && !r.substituido_por_alocacao_id
        && (vazio(r.data_inicio) || String(r.data_inicio) <= hoje) && (vazio(r.data_fim) || String(r.data_fim) >= hoje));
      if (!vinculo) { erros.colaborador_id = 'Esta pessoa não está alocada a esta ação hoje.'; return; }
      // Ponto da ação (opcional): tem de ser desta ação e estar em curso; o nome do ponto vem do servidor.
      let nomeDoPonto: string | null = null;
      if (!vazio(final.acao_ponto_id)) {
        let lig;
        try { lig = servicos.registros.obterNoEscopo(usuario, 'acao_pontos', String(final.acao_ponto_id)); } catch { erros.acao_ponto_id = 'Ponto da ação inexistente.'; return; }
        const ep = erroPontoDoCheckin({ acaoDaLigacao: String(lig.acao_id), acaoDoCheckin: String(final.acao_id), estado: String(lig.status), dataInicio: vazio(lig.data_inicio) ? null : String(lig.data_inicio),
          dataFim: vazio(lig.data_fim) ? null : String(lig.data_fim), promotoraId: vazio(lig.promotora_id) ? null : String(lig.promotora_id), pessoaId: String(final.colaborador_id), hoje });
        if (ep) { erros.acao_ponto_id = ep; return; }
        nomeDoPonto = String(lig.ponto_nome ?? '');
      }
      // Janela de horário: fora do dia ou da janela de check-in só com autorização APROVADA (ou ação que permite fora do horário).
      const agora = new Date();
      const hora = new Date(agora.getTime() + 3600000).toISOString().slice(11, 16);
      const autorizado = servicos.store.todos('autorizacoes_checkin').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.status === 'APROVADO'
        && r.tipo === 'CHECKIN_FORA_HORARIO' && r.acao_id === final.acao_id && r.colaborador_id === final.colaborador_id && r.data === hoje);
      const ava = avaliarCheckin({ janela: janelaDoDia(acao, hoje), hora, permitirForaHorario: acao.permitir_fora_horario === true || acao.permitir_fora_horario === 1, autorizado });
      if (!ava.ok) {
        // Pedido automático à supervisão (uma vez por pessoa, ação e dia): o check-in recusado deixa o pedido pendente.
        const pendente = servicos.store.todos('autorizacoes_checkin').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.status === 'PENDENTE'
          && r.tipo === 'CHECKIN_FORA_HORARIO' && r.acao_id === final.acao_id && r.colaborador_id === final.colaborador_id && r.data === hoje);
        let aviso = '';
        if (!pendente) {
          try {
            servicos.registros.criar(usuario, 'autorizacoes_checkin', { acao_id: final.acao_id, data: hoje, tipo: 'CHECKIN_FORA_HORARIO', hora_tentativa: hora, motivo: 'Pedido automático: check-in recusado fora do horário.' },
              { porServico: true, definir: { colaborador_id: final.colaborador_id } });
            aviso = ' Foi enviado um pedido de autorização à supervisão.';
          } catch { /* o pedido é auxiliar: a recusa do check-in mantém-se */ }
        } else aviso = ' Já há um pedido de autorização pendente.';
        erros.acao_id = ava.erro + aviso; return;
      }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('acao_nome', String(acao.nome ?? '')); fixar('colaborador_nome', String(pessoa.nome ?? ''));
      if (nomeDoPonto !== null) fixar('ponto', nomeDoPonto);
      const temFoto = !vazio(final.foto_checkin_uri); const pendente = !temFoto && (final.foto_checkin_pendente === true || final.foto_checkin_pendente === 1);
      fixar('foto_checkin_pendente', pendente);
      fixar('foto_checkin_origem', origemFotoCheckin({ temFoto, pendente, origemDita: vazio(final.foto_checkin_origem) ? null : String(final.foto_checkin_origem), motivoSemFoto: vazio(final.motivo_sem_foto) ? null : String(final.motivo_sem_foto) }));
      fixar('foto_checkin_em', temFoto || pendente ? new Date().toISOString() : null);
      fixar('data', hoje); fixar('status', 'CHECKIN'); fixar('checkin_em', new Date().toISOString());
      fixar('checkout_com_pendencias', false); fixar('saida_antecipada', false); fixar('checkout_revertido', false); fixar('fechado_no_dia_seguinte', false); fixar('ponto_regularizado', false);
      for (const k of ['checkout_lat', 'checkout_lng', 'request_id_checkout', 'motivo_saida', 'pendencias_checkout', 'justificativa_fecho', 'motivo_reversao', 'motivo_decisao']) fixar(k, null);
      // Repetir o mesmo pedido (rede instável) não cria outra presença: a unicidade por ação, pessoa e dia trata o resto.
      if (!vazio(final.request_id_checkin) && servicos.store.todos('presencas_acao').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.request_id_checkin === final.request_id_checkin)) {
        erros.request_id_checkin = 'Este check-in já foi registado.';
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma presença não se arquiva.'); },
    // Pontos no ranking (réplica de awardPoints): check-in ao abrir, check-out ao fechar, estorno ao reverter o check-out. O ranking é auxiliar: nunca impede a presença.
    depois({ acao, registro, atual, usuario, servicos }) {
      if (acao !== 'criar' && acao !== 'editar') return;
      if (vazio(registro.colaborador_id) || vazio(registro.acao_id)) return;
      try {
        const acaoReg = servicos.store.todos('acoes_campo').find((x) => x.id === registro.acao_id && x.empresa_id === registro.empresa_id);
        const ligada = !acaoReg || !(acaoReg.pontuacao_ativa === false || acaoReg.pontuacao_ativa === 0);
        const lancar = (d: Record<string, Valor>, chave: string) => servicos.registros.criar(usuario, 'eventos_performance_campo', { ...d, chave_idempotencia: chave }, {
          porServico: true, definir: { colaborador_id: registro.colaborador_id, acao_id: registro.acao_id, origem_id: String(registro.id) },
        });
        const hora = (iso: Valor) => new Date(new Date(String(iso)).getTime() + 3600000).toISOString().slice(11, 16);
        const dia = String(registro.data ?? '');
        const regra = regraDaAcao(servicos.store.todos('regras_pontuacao_campo').filter((r) => !r.arquivado && r.empresa_id === registro.empresa_id), String(registro.acao_id));
        const colab = String(registro.colaborador_id); const acaoId = String(registro.acao_id);
        if (!atual && registro.ponto_regularizado !== true && registro.ponto_regularizado !== 1 && !vazio(registro.checkin_em) && acaoReg && ligada) {
          const j = janelaDoDia(acaoReg, dia);
          lancar({ tipo: 'OPERACAO_CHECKIN', pontos: pontosCheckin(pontual(hora(registro.checkin_em), j.checkin_inicio, j.checkin_fim), regra), motivo: 'Check-in' }, chaveCheckin(acaoId, dia, colab));
        }
        if (atual && vazio(atual.checkout_em) && !vazio(registro.checkout_em) && acaoReg && ligada && registro.ponto_regularizado !== true && registro.ponto_regularizado !== 1) {
          const j = janelaDoDia(acaoReg, dia);
          lancar({ tipo: 'OPERACAO_CHECKOUT', pontos: pontosCheckout(pontual(hora(registro.checkout_em), j.checkout_inicio, j.checkout_fim), regra), motivo: 'Check-out' }, chaveCheckout(acaoId, dia, colab));
          // Bónus de substituição (alocação que substitui outra, uma vez por alocação) e de dia completo (todos os passos obrigatórios concluídos).
          const aloc = servicos.store.todos('alocacoes_acao').find((a) => !a.arquivado && a.empresa_id === registro.empresa_id && a.acao_id === acaoId && a.pessoa_id === colab && !vazio(a.substitui_alocacao_id));
          // Chave repetida (2.º dia) recusa o lançamento: não pode impedir o bónus de dia completo que vem a seguir.
          if (aloc) { try { lancar({ tipo: 'MERITO_SUBSTITUICAO', pontos: regra.pontos_substituicao, motivo: 'Substituição de equipa concluída com check-out.' }, chaveSubstituicao(acaoId, String(aloc.id))); } catch { /* já lançado */ } }
          const { obrigatorios, concluidos } = passosDoRoteiro(servicos, registro);
          const idsObrigatorios = obrigatorios.map((i) => i.id);
          if (registro.status !== 'SAIU_SEM_CONCLUIR' && registro.status !== 'INCOMPLETO' && diaCompleto(idsObrigatorios, concluidos)) {
            lancar({ tipo: 'MERITO_DIA_COMPLETO', pontos: regra.bonus_dia_completo, motivo: 'Atividades obrigatórias concluídas no dia.' }, chaveDiaCompleto(acaoId, dia, colab));
          }
        }
        if (atual && !vazio(atual.checkout_em) && vazio(registro.checkout_em) && (registro.checkout_revertido === true || registro.checkout_revertido === 1)) {
          const doRegisto = servicos.store.todos('eventos_performance_campo').filter((e) => e.origem_id === String(registro.id) && e.empresa_id === registro.empresa_id);
          const motivo = `Estorno de pontos — reversão de check-out por engano: ${String(registro.checkout_revertido_motivo ?? '')}`.slice(0, 800);
          for (const est of estornosDoCheckout(doRegisto.map((e) => ({ tipo: String(e.tipo), pontos: Number(e.pontos ?? 0), chave: String(e.chave_idempotencia ?? '') })))) {
            lancar({ tipo: est.tipo, pontos: est.pontos, motivo }, est.chave);
          }
        }
      } catch { /* o ranking é auxiliar */ }
    },
  },
  acoes: [
    fecharVisita('checkout', 'Check-out', false),
    fecharVisita('sair_com_pendencias', 'Sair mesmo assim', true),
    { chave: 'sair_sem_concluir', rotulo: 'Sair sem concluir', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'CHECKIN',
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (registro.status !== 'CHECKIN') falhar(409, 'A visita já está fechada.');
        const e = erroMotivoSaida(vazio(registro.motivo_saida) ? '' : String(registro.motivo_saida));
        if (e) falhar(422, e);
        return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: {
          status: 'SAIU_SEM_CONCLUIR', checkout_em: new Date().toISOString(), checkout_com_pendencias: false,
        } });
      } },
    { chave: 'forcar_fecho', rotulo: 'Forçar fecho', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => r.status === 'CHECKIN',
      confirmar: { titulo: 'Fechar a visita incompleta?', texto: 'Fica registado quem forçou e a justificação.', rotulo: 'Forçar fecho' },
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const e = erroForcarFecho(veEquipa(pode), vazio(registro.justificativa_fecho) ? '' : String(registro.justificativa_fecho));
        if (e) falhar(veEquipa(pode) ? 422 : 403, e);
        if (registro.status !== 'CHECKIN') falhar(409, 'A visita já está fechada.');
        const agora = new Date().toISOString();
        return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: {
          status: estadoCheckout({ forcar: true, comPendencias: false }), checkout_em: agora, checkout_com_pendencias: false,
          forcado_por_id: usuario.id, forcado_por_nome: usuario.nome, forcado_em: agora,
        } });
      } },
    { chave: 'fechar_dia_anterior', rotulo: 'Fechar visita de ontem', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'CHECKIN' && !vazio(r.data) && String(r.data) < dataDeLuanda(),
      executar: ({ registro, usuario, servicos, falhar }) => {
        const e = erroFecharDiaAnterior({ estado: String(registro.status ?? ''), dia: vazio(registro.data) ? null : String(registro.data), hoje: dataDeLuanda() });
        if (e) falhar(409, e);
        const agora = new Date().toISOString();
        // Pendências do roteiro (T44 já feito): passos obrigatórios visíveis à pessoa que ela não concluiu nesta ação.
        const { obrigatorios, concluidos } = passosDoRoteiro(servicos, registro, true);
        // Se a visita foi revertida e fechada de novo, o texto gerado antes refaz-se; o que a pessoa escreveu mantém-se.
        const pendencias = pendenciasAGravar(vazio(registro.pendencias_checkout) ? null : String(registro.pendencias_checkout), pendenciasDoRoteiro(obrigatorios, concluidos), obrigatorios.map((i) => i.titulo));
        // O check-in original mantém-se; conta como «saiu sem concluir» e fica marcada como fechada no dia seguinte.
        return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: {
          status: 'SAIU_SEM_CONCLUIR', checkout_em: agora, checkout_com_pendencias: false, fechado_no_dia_seguinte: true, fechado_no_dia_seguinte_em: agora,
          motivo_saida: vazio(registro.motivo_saida) ? 'Fechado no dia seguinte' : String(registro.motivo_saida),
          ...(pendencias.alterar ? { pendencias_checkout: pendencias.texto } : {}),
        } });
      } },
    ...(['APROVADO', 'CONTESTADO'] as const).map((dec): DefAcao => ({
      chave: dec === 'APROVADO' ? 'aprovar_presenca' : 'contestar_presenca', rotulo: dec === 'APROVADO' ? 'Aprovar presença' : 'Contestar presença', icone: 'acao', permissao: 'editar',
      tom: dec === 'CONTESTADO' ? 'perigo' : undefined, visivel: (r) => r.status === 'PENDENTE_APROVACAO',
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const motivo = vazio(registro.motivo_decisao) ? '' : String(registro.motivo_decisao).trim();
        const e = erroDecidirPresenca({ veEquipa: veEquipa(pode), estado: String(registro.status ?? ''), decisao: dec, motivo,
          checkinEm: vazio(registro.checkin_em) ? null : String(registro.checkin_em), checkoutEm: vazio(registro.checkout_em) ? null : String(registro.checkout_em) });
        if (e) falhar(e.status, e.erro);
        return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: {
          status: dec, aprovado_por_id: usuario.id, aprovado_por_nome: usuario.nome, aprovado_em: new Date().toISOString(),
          motivo_contestacao: dec === 'CONTESTADO' ? motivo : null, motivo_decisao: null,
        } });
      },
    })),
    { chave: 'anexar_foto_checkin', rotulo: 'Anexar foto do check-in', icone: 'acao', permissao: 'editar', visivel: (r) => r.foto_checkin_pendente === true || r.foto_checkin_pendente === 1,
      executar: ({ registro, usuario, servicos, falhar }) => {
        const e = erroAnexarFotoCheckin({ pendente: registro.foto_checkin_pendente === true || registro.foto_checkin_pendente === 1, foto: vazio(registro.foto_checkin_uri) ? null : String(registro.foto_checkin_uri) });
        if (e) falhar(e.status, e.erro);
        return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: { foto_checkin_pendente: false, foto_checkin_origem: 'OFFLINE' } });
      } },
    { chave: 'reverter_checkout', rotulo: 'Reverter check-out', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => r.status !== 'CHECKIN' && !vazio(r.checkout_em) && !(r.checkout_revertido === true || r.checkout_revertido === 1),
      confirmar: { titulo: 'Reverter o check-out?', texto: 'A visita volta a estar aberta; ficam guardados o check-out original, quem reverteu e o motivo.', rotulo: 'Reverter' },
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const e = erroReverterCheckout({ veEquipa: veEquipa(pode), checkoutEm: vazio(registro.checkout_em) ? null : String(registro.checkout_em),
          jaRevertido: registro.checkout_revertido === true || registro.checkout_revertido === 1, motivo: vazio(registro.motivo_reversao) ? '' : String(registro.motivo_reversao) });
        if (e) falhar(e.status, e.erro);
        return servicos.registros.atualizar(usuario, 'presencas_acao', String(registro.id), {}, { porServico: true, definir: {
          status: 'CHECKIN', checkout_em: null, checkout_com_pendencias: false, checkout_lat: null, checkout_lng: null, request_id_checkout: null,
          saida_antecipada: false, checkout_revertido: true, checkout_revertido_motivo: String(registro.motivo_reversao).trim(),
          checkout_revertido_por_id: usuario.id, checkout_revertido_por_nome: usuario.nome, checkout_revertido_em: new Date().toISOString(),
          checkout_original_em: registro.checkout_em, checkout_original_status: registro.status, motivo_reversao: null,
        } });
      } },
  ],
});
