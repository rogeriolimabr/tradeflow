import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa, dataDeLuanda } from '../regras.js';
import { estadoEntrada, erroGps, erroConfirmarGps, entradaAntecipada, decidirSaida } from '../presenca.ts';

const ORIGENS = [op('BOTAO', 'Botão', 'azul'), op('AUTOMATICO', 'Automático', 'cinza')];
const ESTADOS_ENTRADA = [op('CONFIRMADO', 'Confirmada', 'verde'), op('ENTRADA_A_CONFIRMAR', 'A confirmar', 'amarelo')];
const ESTADOS_PRESENCA = [op('PRESENTE', 'Presente', 'verde'), op('FALTA', 'Falta', 'vermelho')];
const ESTADOS_GPS = [op('GPS_PENDENTE', 'GPS pendente', 'cinza'), op('COM_GPS', 'Com GPS', 'verde'), op('SEM_GPS', 'Sem GPS', 'amarelo')];
const MOTIVOS_GPS = [op('GPS_SEM_SINAL', 'Sem sinal', 'amarelo'), op('PERMISSAO_NEGADA', 'Permissão negada', 'amarelo'), op('APARELHO_SEM_GPS', 'Aparelho sem GPS', 'amarelo'), op('SEM_JUSTIFICACAO', 'Sem justificação', 'vermelho')];
const SO_SERVIDOR = ['entrada_antecipada', 'entrada_antecipada_min', 'motivo_fecho', 'origem_fecho', 'fora_turno', 'gps_confirmado_por', 'gps_confirmado_em'];
const FIXOS = ['colaborador_id', 'data', 'origem_registo'];

/**
 * Presença diária (réplica de AtaPresenca do Base44): uma por colaborador e dia. A entrada automática fica a confirmar;
 * GPS com/sem e justificação; só a supervisão confirma sem GPS; a saída exige confirmação explícita e nunca é automática.
 */
export const presencas = definirRecurso({
  nome: 'presencas',
  rotulo: 'Presença diária',
  singular: 'Presença',
  icone: 'relogio',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Entrada e saída do dia com GPS. A entrada automática só conta como presença depois de confirmada.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'origem_registo', rotulo: 'Origem do registo', tipo: 'enum', opcoes: ORIGENS, padrao: 'BOTAO', filtro: true },
    { nome: 'estado_entrada', rotulo: 'Estado da entrada', tipo: 'enum', opcoes: ESTADOS_ENTRADA, padrao: 'CONFIRMADO', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Presença', tipo: 'enum', opcoes: ESTADOS_PRESENCA, padrao: 'PRESENTE', lista: true, filtro: true },
    { nome: 'hora_entrada', rotulo: 'Hora de entrada', tipo: 'texto', max: 5, lista: true, ajuda: 'HH:MM' },
    { nome: 'inicio_turno', rotulo: 'Início do turno', tipo: 'texto', max: 5, ajuda: 'HH:MM' },
    { nome: 'entrada_antecipada', rotulo: 'Entrada antecipada', tipo: 'booleano', somenteLeitura: true },
    { nome: 'entrada_antecipada_min', rotulo: 'Minutos de antecedência', tipo: 'inteiro', min: 0, somenteLeitura: true },
    { nome: 'hora_saida', rotulo: 'Hora de saída', tipo: 'texto', max: 5, lista: true, ajuda: 'HH:MM' },
    { nome: 'confirmacao_saida_explicita', rotulo: 'Confirmou a saída', tipo: 'booleano' },
    { nome: 'justificacao_fecho', rotulo: 'Justificação do fecho por outra pessoa', tipo: 'texto', max: 300 },
    { nome: 'motivo_fecho', rotulo: 'Motivo do fecho', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'origem_fecho', rotulo: 'Origem do fecho', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'fora_turno', rotulo: 'Saída fora do turno', tipo: 'booleano', somenteLeitura: true, filtro: true },
    { nome: 'gps_status', rotulo: 'GPS', tipo: 'enum', opcoes: ESTADOS_GPS, padrao: 'GPS_PENDENTE', filtro: true },
    { nome: 'geo_lat', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'geo_lng', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'gps_motivo', rotulo: 'Motivo sem GPS', tipo: 'enum', opcoes: MOTIVOS_GPS },
    { nome: 'gps_justificacao', rotulo: 'Justificação sem GPS', tipo: 'texto', max: 300 },
    { nome: 'gps_confirmado', rotulo: 'Sem GPS confirmado pela supervisão', tipo: 'booleano' },
    { nome: 'gps_confirmado_por', rotulo: 'Confirmado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'gps_confirmado_em', rotulo: 'Confirmado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  unicos: [['colaborador_id', 'data']],
  escopo: escopoDoColaborador,
  pendencias: [
    { chave: 'entrada_a_confirmar', rotulo: 'Entradas a confirmar', teste: (r) => r.estado_entrada === 'ENTRADA_A_CONFIRMAR' },
    { chave: 'sem_gps', rotulo: 'Sem GPS por confirmar', teste: (r) => r.gps_status === 'SEM_GPS' && !r.gps_confirmado },
  ],
  distribuicoes: [{ titulo: 'Presenças por estado da entrada', campo: 'estado_entrada' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode } = ctx;
      const equipa = veEquipa(pode);
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      else if (vazio(final.colaborador_id)) erros.colaborador_id = 'Escolha o colaborador.';
      const fixar = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      for (const k of SO_SERVIDOR) if (atual) fixar(k, atual[k] ?? null); else fixar(k, null);
      if (atual) {
        for (const k of FIXOS) fixar(k, atual[k] ?? null);
      } else {
        if (vazio(final.data)) fixar('data', dataDeLuanda());
        if (!equipa) { fixar('status', 'PRESENTE'); fixar('gps_confirmado', false); }
        fixar('estado_entrada', estadoEntrada(String(final.origem_registo ?? 'BOTAO')));
      }
      if (!equipa && atual) {
        // Só a supervisão confirma a entrada automática, a falta e o ponto sem GPS.
        for (const k of ['estado_entrada', 'status', 'gps_confirmado']) fixar(k, atual[k] ?? null);
      }
      const erroDoGps = erroGps({ gps_status: String(final.gps_status ?? ''), geo_lat: final.geo_lat as number | null, geo_lng: final.geo_lng as number | null, gps_motivo: final.gps_motivo as string | null, gps_justificacao: final.gps_justificacao as string | null });
      if (erroDoGps) erros[erroDoGps.campo] = erroDoGps.texto;
      if (final.gps_confirmado && !atual?.gps_confirmado) {
        const e = erroConfirmarGps(equipa, String(final.gps_status ?? ''));
        if (e) erros.gps_confirmado = e;
        else { fixar('gps_confirmado_por', usuario.nome ?? usuario.email ?? usuario.id); fixar('gps_confirmado_em', new Date().toISOString()); }
      }
      if (atual?.gps_confirmado && !final.gps_confirmado) fixar('gps_confirmado', true); // não se desfaz
      if (!vazio(final.hora_entrada) && !vazio(final.inicio_turno)) {
        const a = entradaAntecipada(String(final.hora_entrada), String(final.inicio_turno));
        fixar('entrada_antecipada', a.entrada_antecipada); fixar('entrada_antecipada_min', a.entrada_antecipada_min);
      }
      if (!vazio(final.hora_saida) && final.hora_saida !== atual?.hora_saida) {
        const dono = String(final.colaborador_id ?? '');
        const r = decidirSaida({
          utilizadorId: String(usuario.colaborador_id ?? usuario.id), donoId: dono, veEquipa: equipa,
          confirmacaoExplicita: final.confirmacao_saida_explicita === true, justificacao: final.justificacao_fecho as string | null,
          horaSaida: String(final.hora_saida), hoje: final.data === dataDeLuanda(),
        });
        if (r.erro) erros[r.erro.campo] = r.erro.texto;
        else { fixar('motivo_fecho', r.motivo_fecho); fixar('origem_fecho', r.origem_fecho); fixar('fora_turno', r.fora_turno); }
      }
    },
  },
});
