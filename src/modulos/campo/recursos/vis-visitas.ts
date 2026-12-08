import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, dataDeLuanda } from '../regras.js';
import { avaliarGpsVis, diferencaRelogioMin, podeFazerCheckinVis, RAIO_VIS_M } from '../visibilidade.ts';

const ESTADOS = [op('CHECKIN_FEITO', 'Check-in feito', 'azul'), op('CHECKOUT_FEITO', 'Check-out feito', 'verde'), op('SEM_REFERENCIA_GPS', 'Sem referência GPS', 'amarelo'), op('FORA_DO_RAIO', 'Fora do raio', 'vermelho'), op('CANCELADA', 'Cancelada', 'cinza')];
const SO_SERVIDOR = ['data', 'checkin_em', 'checkout_em', 'distancia_loja_m', 'distancia_checkout_m', 'status', 'loja_sem_referencia', 'motivo_sem_referencia', 'fora_do_raio', 'raio_configurado_m', 'diff_dispositivo_servidor_min'];

/**
 * Visita de Visibilidade PDV (réplica de Vis_Visita e visCheckInOut): check-in exige ponto de entrada do dia, só um
 * aberto por loja e dia, hora e distância (raio 250 m) do servidor, nunca bloqueia por GPS; o check-out exige confirmação e fecha uma só vez.
 */
export const visVisitas = definirRecurso({
  nome: 'vis_visitas',
  rotulo: 'Visitas de visibilidade',
  singular: 'Visita de visibilidade',
  icone: 'visita',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Check-in e check-out do merchandiser na loja, com GPS validado no servidor (raio de 250 m).',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'colaborador_id', rotulo: 'Merchandiser', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: ESTADOS, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'checkin_em', rotulo: 'Check-in', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'checkin_lat', rotulo: 'Latitude do check-in', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'checkin_lng', rotulo: 'Longitude do check-in', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'checkin_precisao_m', rotulo: 'Precisão do GPS (m)', tipo: 'numero', min: 0 },
    { nome: 'checkout_em', rotulo: 'Check-out', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'checkout_lat', rotulo: 'Latitude do check-out', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'checkout_lng', rotulo: 'Longitude do check-out', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'confirmado_checkout', rotulo: 'Confirmou dados e evidências', tipo: 'booleano', padrao: false },
    { nome: 'distancia_loja_m', rotulo: 'Distância no check-in (m)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'distancia_checkout_m', rotulo: 'Distância no check-out (m)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'loja_sem_referencia', rotulo: 'Loja sem referência GPS', tipo: 'booleano', somenteLeitura: true, filtro: true },
    { nome: 'motivo_sem_referencia', rotulo: 'Motivo (sem referência)', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'fora_do_raio', rotulo: 'Fora do raio', tipo: 'booleano', somenteLeitura: true, filtro: true },
    { nome: 'raio_configurado_m', rotulo: 'Raio (m)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'dispositivo_em', rotulo: 'Hora no telemóvel', tipo: 'dataHora', ajuda: 'Só diagnóstico: não bloqueia.' },
    { nome: 'diff_dispositivo_servidor_min', rotulo: 'Diferença telemóvel↔servidor (min)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'textoLongo' },
  ],
  escopo: escopoDoColaborador,
  pendencias: [
    { chave: 'sem_checkout', rotulo: 'Sem check-out', teste: (r) => vazio(r.checkout_em) && r.status !== 'CANCELADA' },
    { chave: 'fora_raio', rotulo: 'Fora do raio da loja', teste: (r) => r.fora_do_raio === true },
  ],
  distribuicoes: [{ titulo: 'Visitas por situação', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      const agora = new Date();
      let loja: Record<string, unknown> | null = null; // tipo-unknown: registo de loja lido do armazenamento sem tipo fixo
      try { loja = servicos.registros.obterNoEscopo(usuario, 'lojas', String(final.loja_id)) as Record<string, unknown>; } catch { /* a validação de referência explica */ } // tipo-unknown: registo de loja lido do armazenamento sem tipo fixo

      if (!atual) {
        // Acesso (visCheckInOut): módulo ativo na empresa e um único vínculo ativo EXECUTOR/MERCHANDISER/SUPERVISOR.
        const empresa = String(usuario.empresa_id ?? '');
        const configs = servicos.store.todos('vis_config_empresa').filter((r) => !r.arquivado && r.empresa_id === empresa);
        if (configs[0]?.ativo !== true || configs.length !== 1) { erros.loja_id = 'Módulo de Visibilidade PDV não ativo para esta empresa.'; return; }
        const membros = servicos.store.todos('vis_membros').filter((r) => !r.arquivado && r.empresa_id === empresa && r.usuario_id === usuario.id && r.ativo === true);
        if (membros.length !== 1 || !podeFazerCheckinVis({ ativo: membros[0]?.ativo, papel: membros[0]?.papel })) { erros.loja_id = 'Sem permissão. Apenas MERCHANDISER, EXECUTOR ou SUPERVISOR podem fazer check-in.'; return; }
        const semColaborador = fixarColaborador(ctx);
        if (semColaborador) erros.colaborador_id = semColaborador;
        const hoje = dataDeLuanda(agora);
        // Ponto obrigatório: sem entrada registada hoje não há check-in.
        if (final.colaborador_id && !erros.colaborador_id) {
          const temPonto = servicos.registros.filtrar(usuario, 'ponto', { colaborador_id: String(final.colaborador_id), data: hoje }).some((p) => !vazio(p.entrada_em));
          if (!temPonto) erros.colaborador_id = 'Antes do check-in, regista o teu ponto de entrada no menu Ponto.';
          const aberta = servicos.registros.filtrar(usuario, 'vis_visitas', { colaborador_id: String(final.colaborador_id), loja_id: String(final.loja_id), data: hoje }).find((v) => vazio(v.checkout_em) && v.status !== 'CANCELADA');
          if (aberta) erros.loja_id = 'Já tens um check-in aberto nesta loja hoje.';
        }
        for (const k of SO_SERVIDOR) delete valores[k];
        const av = avaliarGpsVis(loja, final.checkin_lat, final.checkin_lng);
        pondo('data', hoje); pondo('checkin_em', agora.toISOString()); pondo('raio_configurado_m', RAIO_VIS_M);
        pondo('distancia_loja_m', av.distancia_loja_m); pondo('loja_sem_referencia', av.loja_sem_referencia);
        pondo('motivo_sem_referencia', av.motivo_sem_referencia); pondo('fora_do_raio', av.fora_do_raio); pondo('status', av.status);
        pondo('diff_dispositivo_servidor_min', diferencaRelogioMin(final.dispositivo_em, agora));
        pondo('confirmado_checkout', false);
        return;
      }

      // Edição: o servidor é dono do estado, das horas e das distâncias; a visita fecha uma só vez.
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, atual[k] as Valor);
      for (const k of ['loja_id', 'colaborador_id', 'checkin_lat', 'checkin_lng', 'checkin_precisao_m', 'dispositivo_em']) if (k in valores) pondo(k, atual[k] as Valor);
      if (!vazio(atual.checkout_em)) { erros.status = 'Check-out já realizado para esta visita.'; return; }
      if (final.confirmado_checkout !== true) { erros.confirmado_checkout = 'Confirme os dados e evidências antes do check-out.'; return; }
      const av = avaliarGpsVis(loja, final.checkout_lat, final.checkout_lng);
      pondo('checkout_em', agora.toISOString()); pondo('distancia_checkout_m', av.distancia_loja_m); pondo('status', 'CHECKOUT_FEITO');
    },
  },
});
