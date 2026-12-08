import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { derivarAcaoId } from '../derivar-acao.ts';
import { diferencaRelogioMin, duracaoMinutos, scoreDaFicha, motivoNaoSelo, lojaPerfeita, relogioSuspeito, statusGeral, validarCheckDiario } from '../checkdiario.ts';

/**
 * Ficha do Check Diário (réplica parcial de CheckDiario do Base44): uma por visita.
 * Loja, colaborador e data vêm da visita; estado geral, motivo do selo e desvio do relógio são calculados aqui.
 */
export const checksDiarios = definirRecurso({
  nome: 'checks_diarios',
  rotulo: 'Check diário',
  singular: 'Check diário',
  icone: 'checklist',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Ficha do dia de trabalho numa loja: como foi preenchida, loja fechada, fotos e conferência do gerente.',
  campos: [
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'visitas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'status_geral', rotulo: 'Estado', tipo: 'enum', opcoes: [op('CONCLUIDO', 'Concluído', 'verde'), op('PENDENTE', 'Pendente', 'amarelo'), op('TRANSCRITO', 'Transcrito', 'azul'), op('LOJA_FECHADA', 'Loja fechada', 'cinza')], somenteLeitura: true, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'tipo_preenchimento', rotulo: 'Como foi preenchido', tipo: 'enum', opcoes: [op('TENHO_CELULAR', 'Com telemóvel', 'verde'), op('SEM_CELULAR_FOTO_SUPERVISOR', 'Sem telemóvel: foto do supervisor', 'azul'), op('SEM_CELULAR_FICHA_PAPEL', 'Sem telemóvel: ficha de papel', 'azul'), op('SEM_INTERNET', 'Sem internet', 'amarelo')], padrao: 'TENHO_CELULAR', filtro: true },
    { nome: 'supervisor_foto_nome', rotulo: 'Supervisor que tirou a foto', tipo: 'texto', max: 120 },
    { nome: 'codigo_ficha', rotulo: 'Código da ficha de papel', tipo: 'texto', max: 60 },
    { nome: 'hora_manual', rotulo: 'Horas introduzidas à mão', tipo: 'booleano', ajuda: 'Só a equipa de supervisão pode preencher horas por outra pessoa.' },
    { nome: 'hora_chegada', rotulo: 'Hora de chegada', tipo: 'texto', max: 5 },
    { nome: 'hora_saida', rotulo: 'Hora de saída', tipo: 'texto', max: 5 },
    { nome: 'loja_fechada', rotulo: 'Loja fechada', tipo: 'booleano', secao: 'Loja fechada' },
    { nome: 'motivo_fechada', rotulo: 'Motivo', tipo: 'texto', max: 500, secao: 'Loja fechada' },
    { nome: 'gerente_nome', rotulo: 'Nome do gerente', tipo: 'texto', max: 120, secao: 'Gerente' },
    { nome: 'checkout_gerente_alt', rotulo: 'Como o gerente confirmou', tipo: 'enum', opcoes: [op('ASSINATURA', 'Assinatura', 'verde'), op('FOTO_REPOSITOR', 'Foto do repositor na loja', 'azul'), op('JUSTIFICATIVA', 'Justificativa', 'amarelo')], secao: 'Gerente' },
    { nome: 'assinatura_gerente', rotulo: 'Assinatura (texto)', tipo: 'texto', max: 200, secao: 'Gerente' },
    { nome: 'foto_prova', rotulo: 'Foto-prova', tipo: 'imagem', secao: 'Fotos' },
    { nome: 'foto_fachada', marcador: 'PENDENTE_SUPERVISOR', rotulo: 'Foto da fachada', tipo: 'imagem', secao: 'Fotos' },
    { nome: 'foto_antes', rotulo: 'Foto antes da gôndola', tipo: 'imagem', secao: 'Fotos' },
    { nome: 'foto_depois', marcador: 'PENDENTE_SUPERVISOR', rotulo: 'Foto depois da gôndola', tipo: 'imagem', secao: 'Fotos' },
    { nome: 'foto_ponto_extra', rotulo: 'Foto do ponto extra', tipo: 'imagem', secao: 'Fotos' },
    { nome: 'foto_concorrente', rotulo: 'Foto da concorrência', tipo: 'imagem', secao: 'Fotos' },
    { nome: 'loja_perfeita', rotulo: 'Selo Loja Perfeita', tipo: 'booleano', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'motivo_nao_selo', rotulo: 'Porque não ganhou o selo Loja Perfeita', tipo: 'texto', somenteLeitura: true, max: 300 },
    { nome: 'foto_pendente_supervisor', rotulo: 'Foto pendente do supervisor', tipo: 'booleano', somenteLeitura: true, lista: true, filtro: true, ajuda: 'Fachada ou foto do depois marcada como PENDENTE_SUPERVISOR (sem telemóvel para fotografar).' },
    { nome: 'evidencia_offline_perdida', rotulo: 'Evidência offline perdida', tipo: 'booleano', lista: true, filtro: true, ajuda: 'Fotos guardadas offline que nunca chegaram ao servidor: conta como evidência em falta. Limpa-se sozinha quando uma foto é enviada depois.' },
    { nome: 'loja_nao_listada_nome', rotulo: 'Loja não listada (pedido de cadastro)', tipo: 'texto', max: 120, ajuda: 'Se a loja não está na lista, escreva o nome: a equipa revê o cadastro. Só na criação; o registo não é bloqueado.' },
    { nome: 'escolha_manual', rotulo: 'Loja fora do histórico', tipo: 'booleano', somenteLeitura: true, filtro: true, ajuda: 'A pessoa nunca visitou esta loja antes. Só o servidor decide; o registo não é bloqueado (vai para a fila de confirmação).' },
    { nome: 'app_versao', rotulo: 'Versão da aplicação', tipo: 'texto', max: 40, secao: 'Relógio', ajuda: 'Telemetria: só se grava na criação.' },
    { nome: 'score_visita', rotulo: 'Pontuação da visita', tipo: 'inteiro', min: 0, max: 100, somenteLeitura: true, lista: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', somenteLeitura: true, filtro: true, ajuda: 'Derivada pela loja e data (ação ativa que inclui a loja); vazio = sem ação. Só se decide na criação.' },
    { nome: 'rupturas', rotulo: 'Itens em ruptura ou a vencer', tipo: 'inteiro', min: 0, somenteLeitura: true },
    { nome: 'duracao_minutos', rotulo: 'Duração (min)', tipo: 'inteiro', min: 0, somenteLeitura: true },
    { nome: 'timezone_dispositivo', rotulo: 'Fuso do telemóvel', tipo: 'texto', max: 60, secao: 'Relógio' },
    { nome: 'timestamp_dispositivo', rotulo: 'Hora do telemóvel (check-in)', tipo: 'dataHora', secao: 'Relógio' },
    { nome: 'diff_dispositivo_servidor_min', rotulo: 'Diferença telemóvel/servidor (min)', tipo: 'inteiro', somenteLeitura: true, lista: true, secao: 'Relógio' },
    { nome: 'observacao', rotulo: 'Dificuldades / observações', tipo: 'textoLongo' },
    { nome: 'ideia_trade', rotulo: 'Ideia de trade marketing', tipo: 'textoLongo' },
    { nome: 'descricao', rotulo: 'Descrição / justificativa', tipo: 'texto', max: 1000 },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id'], ['visita_id']],
  escopo: escopoDoColaborador,
  validar: (r) => validarCheckDiario(r),
  pendencias: [
    { chave: 'relogio_suspeito', rotulo: 'Hora do telemóvel diferente do servidor', teste: (r) => relogioSuspeito(r.diff_dispositivo_servidor_min as number | null) },
    { chave: 'foto_pendente', rotulo: 'Fotos à espera do supervisor', teste: (r) => r.foto_pendente_supervisor === true },
    { chave: 'evidencia_offline', rotulo: 'Evidência offline perdida', teste: (r) => r.evidencia_offline_perdida === true },
    { chave: 'transcrito', rotulo: 'Transcritos por validar', teste: (r) => r.status_geral === 'TRANSCRITO' },
  ],
  distribuicoes: [{ titulo: 'Check diário por estado', campo: 'status_geral' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      // A visita não muda (arquiva-se a ficha e cria-se outra).
      if (atual && 'visita_id' in valores && valores.visita_id !== atual.visita_id) erros.visita_id = 'A visita não se altera.';
      // Horas à mão: só a equipa.
      if (final.hora_manual === true && !veEquipa(pode)) erros.hora_manual = 'Só a equipa de supervisão preenche horas por outra pessoa.';
      let visitaConcluida = false;
      let gpsOk = false;
      if (!vazio(final.visita_id) && !erros.visita_id) {
        try {
          const visita = servicos.registros.obterNoEscopo(usuario, 'visitas', String(final.visita_id));
          for (const k of ['loja_id', 'colaborador_id', 'data']) { valores[k] = visita[k] ?? null; final[k] = valores[k]; }
          visitaConcluida = visita.status === 'CONCLUIDA';
          gpsOk = Number(visita.checkin_lat) !== 0 && !vazio(visita.checkin_lat);
        } catch { erros.visita_id = 'Visita inexistente ou de outra pessoa.'; }
      }
      // Relógio: carimbado só na criação (o check-out nunca o sobrescreve).
      if (atual) {
        for (const k of ['timestamp_dispositivo', 'diff_dispositivo_servidor_min']) { valores[k] = atual[k] ?? null; final[k] = valores[k]; }
      } else {
        const diff = diferencaRelogioMin(final.timestamp_dispositivo as string | null, new Date().toISOString());
        valores.diff_dispositivo_servidor_min = diff; final.diff_dispositivo_servidor_min = diff;
      }
      // Loja fora do histórico (escolha manual): decidida só na criação, pelas visitas anteriores da pessoa à loja.
      if (atual) {
        valores.escolha_manual = atual.escolha_manual === true; final.escolha_manual = valores.escolha_manual;
        valores.loja_nao_listada_nome = atual.loja_nao_listada_nome ?? null; final.loja_nao_listada_nome = valores.loja_nao_listada_nome;
      } else if (!erros.visita_id) {
        const nomeNovo = typeof final.loja_nao_listada_nome === 'string' ? final.loja_nao_listada_nome.trim() : '';
        valores.loja_nao_listada_nome = nomeNovo || null; final.loja_nao_listada_nome = valores.loja_nao_listada_nome;
        const antes = servicos.registros.filtrar(usuario, 'visitas', { loja_id: String(final.loja_id ?? ''), colaborador_id: String(final.colaborador_id ?? '') });
        const manual = nomeNovo !== '' || !antes.some((v) => v.id !== final.visita_id); // loja não listada é sempre manual
        valores.escolha_manual = manual; final.escolha_manual = manual;
      }
      // Vínculo à ação (loja + data + empresa): só na criação; falha ou sem ação = vazio, nunca bloqueia a ficha.
      if (atual) { valores.acao_id = atual.acao_id ?? null; final.acao_id = valores.acao_id; }
      else {
        const empresaFicha = String(final.empresa_id ?? usuario.empresa_id ?? '');
        const derivada = derivarAcaoId(servicos, empresaFicha, String(final.loja_id ?? ''), String(final.data ?? ''));
        valores.acao_id = derivada; final.acao_id = derivada;
      }
      // Telemetria da versão: só na criação, nunca sobrescrita.
      if (atual) { valores.app_versao = atual.app_versao ?? null; final.app_versao = valores.app_versao; }
      // Foto pendente do supervisor (fachada ou depois): só o servidor decide.
      const pendente = final.foto_fachada === 'PENDENTE_SUPERVISOR' || final.foto_depois === 'PENDENTE_SUPERVISOR';
      valores.foto_pendente_supervisor = pendente; final.foto_pendente_supervisor = pendente;
      // Evidência offline perdida (marcada pela app); ao sincronizar uma foto real sem reafirmar a marca, o servidor limpa-a.
      const camposFoto = ['foto_prova', 'foto_fachada', 'foto_antes', 'foto_depois', 'foto_ponto_extra', 'foto_concorrente'];
      const sincronizou = !!atual && camposFoto.some((k) => typeof valores[k] === 'string' && valores[k] !== 'PENDENTE_SUPERVISOR' && valores[k] !== atual[k]);
      const perdida = sincronizou && valores.evidencia_offline_perdida !== true ? false : final.evidencia_offline_perdida === true;
      valores.evidencia_offline_perdida = perdida; final.evidencia_offline_perdida = perdida;
      // Score, rupturas e duração: sempre calculados aqui a partir dos itens da ficha (nunca vêm do cliente).
      const itens = atual ? servicos.registros.filtrar(usuario, 'check_itens', { check_diario_id: atual.id }) : [];
      const sc = scoreDaFicha(final, gpsOk, itens);
      valores.score_visita = sc.score; final.score_visita = sc.score;
      valores.rupturas = sc.rupturas; final.rupturas = sc.rupturas;
      const dur = final.loja_fechada === true ? 0 : duracaoMinutos(final.hora_chegada, final.hora_saida);
      valores.duracao_minutos = dur; final.duracao_minutos = dur;
      const estado = statusGeral(final, visitaConcluida);
      valores.status_geral = estado; final.status_geral = estado;
      const calc = { score: sc.score, rupturas: sc.rupturas, avaliaveis: itens.filter((i) => i.status !== 'OFF').length };
      const perfeita = lojaPerfeita(final, calc);
      valores.loja_perfeita = perfeita; final.loja_perfeita = perfeita;
      const motivo = motivoNaoSelo(final, calc);
      valores.motivo_nao_selo = motivo; final.motivo_nao_selo = motivo;
    },
    // Loja fora do histórico: entra na fila de confirmação (o registo da ficha nunca é bloqueado por isto).
    depois(ctx) {
      // Progresso do roteiro do dia: a ficha mudou, o roteiro refaz a contagem (atualizarProgressoRoteiro).
      try {
        const rs = ctx.servicos.registros.filtrar(ctx.usuario, 'roteiros_diarios', { colaborador_id: String(ctx.registro.colaborador_id ?? ''), data: String(ctx.registro.data ?? '') });
        for (const rd of rs) ctx.servicos.registros.atualizar(ctx.usuario, 'roteiros_diarios', rd.id, {}, { porServico: true });
      } catch { /* o roteiro é auxiliar: nunca impede a ficha */ }
      if (ctx.acao !== 'criar' || ctx.registro.escolha_manual !== true) return;
      try {
        const loja = ctx.servicos.registros.obterNoEscopo(ctx.usuario, 'lojas', String(ctx.registro.loja_id));
        const naoListada = typeof ctx.registro.loja_nao_listada_nome === 'string' && ctx.registro.loja_nao_listada_nome !== '';
        const nota = naoListada ? 'Pedido de cadastro de loja não listada. O registo não foi bloqueado.' : 'Loja escolhida fora do histórico habitual. O registo não foi bloqueado.';
        ctx.servicos.registros.criar(ctx.usuario, 'atribuicoes_confirmar', { nota }, {
          porServico: true,
          definir: { colaborador_id: ctx.registro.colaborador_id, loja_id: naoListada ? null : ctx.registro.loja_id, loja_nome: naoListada ? ctx.registro.loja_nao_listada_nome : loja.nome, loja_nao_listada: naoListada, modulo: 'CHECKIN', registro_id: ctx.registro.id, data: ctx.registro.data },
        });
      } catch { /* a fila é auxiliar: nunca impede o registo da visita */ }
    },
  },
});
