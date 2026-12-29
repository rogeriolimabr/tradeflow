import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { dataDeLuanda, escopoDoColaborador } from '../regras.js';
import { erroCheckOutSupervisor, horaDeLuanda, limparPendencias } from '../presenca-supervisor.ts';
import { vazio } from '../../../nucleo/texto.ts';

// Só o servidor escreve estes campos no check-in; o check-out escreve-se enquanto o dia está aberto e fecha-se pela ação.
const SO_SERVIDOR = ['colaborador_nome', 'data', 'checkin_hora', 'checkin_em', 'checkout_hora', 'checkout_em'];
const DO_CHECKOUT = ['checkout_loja', 'checkout_lat', 'checkout_lng', 'pendencias_json', 'observacoes'];

/**
 * Presença diária do supervisor/coordenador (réplica de PresencaSupervisorCampo / presencaSupervisorCampo do Base44): criar = check-in
 * (um por pessoa e dia; hora, dia e nome do servidor; loja ≤ 120 letras); a ação `check_out` fecha o dia (só hoje, só depois do check-in,
 * uma só vez; pendências até 20 de 300 letras, observações ≤ 1000). O Base44 deixava repetir o check-in a sobrescrever; aqui é recusado.
 * Só supervisão e gestão (a matriz do módulo não dá este recurso ao promotor).
 */
export const presencasSupervisorCampo = definirRecurso({
  nome: 'presencas_supervisor_campo',
  rotulo: 'Presença da supervisão',
  singular: 'Presença da supervisão',
  icone: 'checklist',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-data',
  descricao: 'Check-in e check-out do dia de supervisores e coordenadores.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'checkin_hora', rotulo: 'Hora de entrada', tipo: 'texto', max: 5, somenteLeitura: true, lista: true },
    { nome: 'checkin_loja', rotulo: 'Loja de entrada', tipo: 'texto', max: 120 },
    { nome: 'checkin_lat', rotulo: 'Latitude (entrada)', tipo: 'numero', min: -90, max: 90 },
    { nome: 'checkin_lng', rotulo: 'Longitude (entrada)', tipo: 'numero', min: -180, max: 180 },
    { nome: 'checkin_em', rotulo: 'Check-in', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'checkout_hora', rotulo: 'Hora de saída', tipo: 'texto', max: 5, somenteLeitura: true, lista: true },
    { nome: 'checkout_loja', rotulo: 'Loja de saída', tipo: 'texto', max: 120 },
    { nome: 'checkout_lat', rotulo: 'Latitude (saída)', tipo: 'numero', min: -90, max: 90 },
    { nome: 'checkout_lng', rotulo: 'Longitude (saída)', tipo: 'numero', min: -180, max: 180 },
    { nome: 'checkout_em', rotulo: 'Check-out', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'pendencias_json', rotulo: 'Pendências', tipo: 'textoLongo', ajuda: 'Lista JSON de textos (até 20); escreve-se antes do check-out.' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 1000 },
  ],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode, falhar } = ctx;
      const gestao = pode('arquivar', 'presencas_supervisor_campo');
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        if (!gestao && atual.colaborador_id !== usuario.colaborador_id) falhar(403, 'Só a própria pessoa (ou a gestão) altera esta presença.');
        // depois do check-in só se escreve o que é do check-out, e só enquanto o dia está aberto
        const aberto = vazio(atual.checkout_em);
        for (const k of Object.keys(valores)) {
          if (aberto && DO_CHECKOUT.includes(k)) {
            fixar(k, k === 'pendencias_json' ? JSON.stringify(limparPendencias(valores[k])) : (valores[k] as string | number | null));
            continue;
          }
          fixar(k, (atual[k] as string | number | null | undefined) ?? null);
        }
        return;
      }
      if (!gestao) { // só em nome próprio: o que vier no pedido é ignorado
        if (!usuario.colaborador_id) { erros.colaborador_id = 'O seu acesso não está ligado a uma ficha de colaborador. Peça ao gestor para o ligar.'; return; }
        fixar('colaborador_id', String(usuario.colaborador_id));
      }
      if (vazio(final.colaborador_id)) { erros.colaborador_id = 'Indique a pessoa (o seu acesso não está ligado a uma ficha de colaborador).'; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      const hoje = dataDeLuanda();
      if (servicos.store.todos('presencas_supervisor_campo').some((r) => !r.arquivado && r.empresa_id === (pessoa.empresa_id ?? usuario.empresa_id) && r.colaborador_id === final.colaborador_id && r.data === hoje)) {
        erros.data = 'O check-in de hoje já foi feito.'; return;
      }
      for (const k of [...SO_SERVIDOR, ...DO_CHECKOUT]) fixar(k, null);
      const agora = new Date();
      fixar('data', hoje); fixar('checkin_hora', horaDeLuanda(agora)); fixar('checkin_em', agora.toISOString()); fixar('colaborador_nome', String(pessoa.nome ?? ''));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'A presença não se arquiva.'); },
  },
  acoes: [
    ((): DefAcao => ({
      chave: 'check_out', rotulo: 'Fazer check-out', icone: 'acao', permissao: 'editar', visivel: (r) => vazio(r.checkout_em),
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        if (!pode('arquivar', 'presencas_supervisor_campo') && registro.colaborador_id !== usuario.colaborador_id) falhar(403, 'Só a própria pessoa (ou a gestão) fecha esta presença.');
        const e = erroCheckOutSupervisor({ data: String(registro.data ?? ''), hoje: dataDeLuanda(), checkinEm: registro.checkin_em ? String(registro.checkin_em) : null, checkoutEm: registro.checkout_em ? String(registro.checkout_em) : null });
        if (e) falhar(e.status, e.erro);
        const agora = new Date();
        return servicos.registros.atualizar(usuario, 'presencas_supervisor_campo', String(registro.id), {}, { porServico: true, definir: { checkout_hora: horaDeLuanda(agora), checkout_em: agora.toISOString() } });
      },
    }))(),
  ],
});
