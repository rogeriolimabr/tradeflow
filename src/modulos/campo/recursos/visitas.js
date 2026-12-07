import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio, formatarNumero } from '../../../nucleo/texto.ts';
import { FUNCOES_CAMPO, FUNCOES_CHEFIA } from '../../organizacao/opcoes.js';
import { STATUS_VISITA, MODO_VISITA } from '../opcoes.js';
import { escopoDoColaborador, fixarColaborador, veEquipa, avaliarCheckin, minutosEntre, dataDeLuanda } from '../regras.js';

/** Visita a uma loja: check-in com GPS (validado contra o raio da loja), trabalho e check-out. */
export const visitas = definirRecurso({
  nome: 'visitas',
  rotulo: 'Visitas',
  singular: 'Visita',
  icone: 'visita',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Check-in e check-out nas lojas. Fora do raio da loja só com motivo.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: [...FUNCOES_CAMPO, ...FUNCOES_CHEFIA] }, lista: true, filtro: true },
    { nome: 'supervisor_id', rotulo: 'Supervisor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CHEFIA }, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_VISITA, padrao: 'EM_CURSO', lista: true, filtro: true },
    { nome: 'modo', rotulo: 'Como foi registada', tipo: 'enum', opcoes: MODO_VISITA, padrao: 'CELULAR', filtro: true },
    { nome: 'dentro_raio', rotulo: 'Dentro do raio da loja', tipo: 'booleano', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'distancia_loja_m', rotulo: 'Distância à loja (m)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'motivo_fora_raio', rotulo: 'Motivo do check-in fora da loja', tipo: 'textoLongo' },
    { nome: 'checkin_em', rotulo: 'Check-in', tipo: 'dataHora', secao: 'Check-in' },
    { nome: 'checkin_lat', rotulo: 'Latitude do check-in', tipo: 'coordenada', min: -90, max: 90, secao: 'Check-in' },
    { nome: 'checkin_lng', rotulo: 'Longitude do check-in', tipo: 'coordenada', min: -180, max: 180, secao: 'Check-in' },
    { nome: 'checkin_precisao_m', rotulo: 'Precisão do GPS (m)', tipo: 'numero', min: 0, secao: 'Check-in' },
    { nome: 'dispositivo_em', rotulo: 'Hora no telemóvel', tipo: 'dataHora', secao: 'Check-in', ajuda: 'Enviada pelo telemóvel no check-in; serve para detetar relógios adulterados.' },
    { nome: 'checkout_em', rotulo: 'Check-out', tipo: 'dataHora', secao: 'Check-out' },
    { nome: 'checkout_lat', rotulo: 'Latitude do check-out', tipo: 'coordenada', min: -90, max: 90, secao: 'Check-out' },
    { nome: 'checkout_lng', rotulo: 'Longitude do check-out', tipo: 'coordenada', min: -180, max: 180, secao: 'Check-out' },
    { nome: 'duracao_minutos', rotulo: 'Duração (min)', tipo: 'inteiro', somenteLeitura: true, lista: true, secao: 'Check-out' },
    { nome: 'loja_fechada', rotulo: 'Loja fechada', tipo: 'booleano', secao: 'Ocorrências' },
    { nome: 'motivo_loja_fechada', rotulo: 'Motivo (loja fechada)', tipo: 'textoLongo', secao: 'Ocorrências' },
    { nome: 'observacoes', rotulo: 'Dificuldades / observações', tipo: 'textoLongo', secao: 'Ocorrências' },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id']],
  escopo: escopoDoColaborador,
  validar(r) {
    const erros = {};
    if (r.loja_fechada && vazio(r.motivo_loja_fechada)) erros.motivo_loja_fechada = 'Diga porque a loja estava fechada.';
    if (r.checkin_em && r.checkout_em && r.checkout_em < r.checkin_em) erros.checkout_em = 'O check-out não pode ser antes do check-in.';
    return erros;
  },
  pendencias: [
    { chave: 'fora_raio', rotulo: 'Check-in fora do raio da loja', teste: (r) => r.dentro_raio === false },
    { chave: 'sem_checkout', rotulo: 'Sem check-out', teste: (r) => r.status === 'PENDENTE' || (r.status === 'EM_CURSO' && r.data < dataDeLuanda()) },
    { chave: 'sem_loja', rotulo: 'Sem loja reconhecida', teste: (r) => vazio(r.loja_id) },
    { chave: 'sem_colaborador', rotulo: 'Sem colaborador reconhecido', teste: (r) => vazio(r.colaborador_id) },
  ],
  distribuicoes: [{ titulo: 'Visitas por situação', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      if (atual && atual.status === 'CONCLUIDA' && !veEquipa(pode)) erros.status = 'Visita já fechada: só o supervisor pode alterar.';
      if (!atual) {
        valores.status = 'EM_CURSO';
        final.status = 'EM_CURSO';
        if (vazio(final.checkin_em)) { valores.checkin_em = new Date().toISOString(); final.checkin_em = valores.checkin_em; }
      }
      if (atual) delete valores.dispositivo_em;
      if (vazio(final.data)) { valores.data = dataDeLuanda(final.checkin_em ?? new Date()); final.data = valores.data; }
      // GPS do check-in contra o raio da loja (calculado aqui, nunca aceite do telemóvel).
      const mudouGps = !atual || ['loja_id', 'checkin_lat', 'checkin_lng'].some((k) => k in valores);
      if (mudouGps && final.loja_id) {
        let loja = null;
        try { loja = servicos.registros.obterNoEscopo(usuario, 'lojas', final.loja_id); } catch { /* a validação de referência explica */ }
        const avaliacao = avaliarCheckin(loja, final.checkin_lat, final.checkin_lng);
        Object.assign(valores, avaliacao);
        Object.assign(final, avaliacao);
        if (avaliacao.dentro_raio === false && vazio(final.motivo_fora_raio)) {
          erros.motivo_fora_raio = `Está a ${formatarNumero(avaliacao.distancia_loja_m)} m da loja (raio de ${loja.geofence_metros ?? 200} m). Diga o motivo para continuar.`;
        }
      }
      if (final.status === 'EM_CURSO' && final.colaborador_id && !erros.colaborador_id) {
        const aberta = servicos.registros.filtrar(usuario, 'visitas', { colaborador_id: final.colaborador_id, status: 'EM_CURSO' })
          .find((v) => v.id !== atual?.id && vazio(final.checkout_em));
        if (aberta) erros.loja_id = 'Já tem uma visita em curso: faça o check-out dessa loja primeiro.';
      }
      if (!vazio(final.checkout_em) && final.status === 'EM_CURSO') { valores.status = 'CONCLUIDA'; final.status = 'CONCLUIDA'; }
      const duracao = minutosEntre(final.checkin_em, final.checkout_em);
      if (duracao !== (final.duracao_minutos ?? null) && !vazio(final.checkout_em)) valores.duracao_minutos = duracao;
    },
  },
});
