import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroRegularizarPonto } from '../presenca-acao.ts';
import { regraDaAcao } from '../regras-pontuacao.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { erroFinalizarDia, ficaSemCheckout, normalizarRespostas, resumoDasRespostas } from '../diario-campo.ts';

const ESTADOS = [op('RASCUNHO', 'Dia aberto', 'amarelo'), op('FINALIZADO', 'Finalizado', 'verde'), op('SEM_CHECKOUT', 'Sem check-out', 'vermelho'), op('FECHADO_AUTO', 'Fechado automaticamente', 'cinza')];
const SO_SERVIDOR = ['status', 'data', 'checkin_em', 'checkout_em', 'colaborador_nome', 'acao_nome', 'conquistas', 'dificuldades', 'sugestoes', 'pontos_ganhos', 'motivo_fechamento', 'fechado_por_nome'];
// tipo-unknown: texto vindo do cliente, validado por normalizarRespostas
const safeJson = (v: unknown): unknown => { try { return JSON.parse(String(v ?? '[]')); } catch { return []; } };

/**
 * Diário do dia (réplica de RegistroDiarioCampo / diarioCampo do Base44): criar = check-in diário (um por pessoa e dia, repetir devolve o mesmo;
 * hora, dia e nomes do servidor; rascunhos de dias anteriores passam a SEM_CHECKOUT); a ação `finalizar` faz o check-out com as respostas da reflexão.
 * Finalizar o dia vale `pontos_checkout` da regra de pontuação (ação > empresa > padrão; 0 com a pontuação da ação desligada) e lança OPERACAO_DIARIO_FINALIZADO no ranking (idempotente por pessoa e dia). As perguntas por IA ficam para depois.
 */
export const registosDiarios = definirRecurso({
  nome: 'registos_diarios',
  rotulo: 'Diário do dia',
  singular: 'Registo do dia',
  icone: 'livro',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Check-in e check-out do dia de cada pessoa, com a reflexão final.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'checkin_em', rotulo: 'Check-in', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'checkout_em', rotulo: 'Check-out', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'RASCUNHO', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'respostas_json', rotulo: 'Respostas', tipo: 'textoLongo', ajuda: 'Lista JSON das respostas da reflexão (até 20); escreve-se enquanto o dia está aberto e fecha-se com «Finalizar o dia».' },
    { nome: 'conquistas', rotulo: 'Conquistas', tipo: 'textoLongo', somenteLeitura: true },
    { nome: 'dificuldades', rotulo: 'Dificuldades', tipo: 'textoLongo', somenteLeitura: true },
    { nome: 'sugestoes', rotulo: 'Sugestões', tipo: 'textoLongo', somenteLeitura: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos do dia', tipo: 'numero', padrao: '0', somenteLeitura: true },
    { nome: 'motivo_fechamento', rotulo: 'Motivo do fecho', tipo: 'texto', max: 500, somenteLeitura: true },
    { nome: 'fechado_por_nome', rotulo: 'Fechado por', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Dias por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // só as respostas se escrevem, enquanto o dia está aberto; o resto muda pela ação finalizar
        for (const k of Object.keys(valores)) {
          if (k === 'respostas_json' && atual.status === 'RASCUNHO') { fixar(k, JSON.stringify(normalizarRespostas(safeJson(valores[k])))); continue; }
          fixar(k, (atual[k] as string | null | undefined) ?? null);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      let acaoNome: string | null = null;
      if (final.acao_id) {
        try { acaoNome = String(servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)).nome ?? ''); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      }
      const hoje = dataDeLuanda();
      const doDono = servicos.store.todos('registos_diarios').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.colaborador_id === final.colaborador_id);
      for (const r of doDono) { // rascunhos de dias anteriores deixam de ocupar o ecrã do dia
        if (ficaSemCheckout(r, hoje)) servicos.registros.atualizar(usuario, 'registos_diarios', String(r.id), {}, { porServico: true, definir: { status: 'SEM_CHECKOUT' } });
      }
      if (doDono.some((r) => r.data === hoje && r.checkin_em)) { erros.data = 'O check-in de hoje já foi feito.'; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('respostas_json', null); fixar('status', 'RASCUNHO'); fixar('data', hoje); fixar('pontos_ganhos', 0);
      fixar('checkin_em', new Date().toISOString()); fixar('colaborador_nome', String(pessoa.nome ?? '')); fixar('acao_nome', acaoNome);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'O diário não se arquiva.'); },
  },
  acoes: [
    ((): DefAcao => ({
      chave: 'finalizar', rotulo: 'Finalizar o dia', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'RASCUNHO',
      executar: ({ registro, usuario, servicos, falhar }) => {
        const agora = new Date().toISOString();
        const e = erroFinalizarDia({ checkinEm: String(registro.checkin_em ?? ''), checkoutEm: null, data: String(registro.data ?? ''), hoje: dataDeLuanda(), agora });
        if (e) falhar(e.status, e.erro);
        const respostas = normalizarRespostas(safeJson(registro.respostas_json));
        const acaoReg = vazio(registro.acao_id) ? null : servicos.store.todos('acoes_campo').find((a) => a.id === registro.acao_id && a.empresa_id === registro.empresa_id) ?? null;
        const ligada = !acaoReg || !(acaoReg.pontuacao_ativa === false || acaoReg.pontuacao_ativa === 0);
        const regra = regraDaAcao(servicos.store.todos('regras_pontuacao_campo').filter((r) => !r.arquivado && r.empresa_id === registro.empresa_id), vazio(registro.acao_id) ? '' : String(registro.acao_id));
        const pontos = ligada ? Math.max(0, regra.pontos_checkout) : 0;
        const feito = servicos.registros.atualizar(usuario, 'registos_diarios', String(registro.id), {}, { porServico: true, definir: {
          status: 'FINALIZADO', checkout_em: agora, respostas_json: JSON.stringify(respostas), ...resumoDasRespostas(respostas), pontos_ganhos: pontos,
        } });
        if (pontos > 0) { // o ranking é auxiliar: nunca impede o fecho do dia
          try {
            servicos.registros.criar(usuario, 'eventos_performance_campo', { tipo: 'OPERACAO_DIARIO_FINALIZADO', pontos, motivo: 'Diário de campo finalizado.', chave_idempotencia: `diario_checkout:${String(registro.colaborador_id)}:${String(registro.data)}` }, {
              porServico: true, definir: { colaborador_id: registro.colaborador_id, ...(vazio(registro.acao_id) ? {} : { acao_id: registro.acao_id }), origem_id: String(registro.id) },
            });
          } catch { /* já lançado */ }
        }
        return feito;
      },
    }))(),
    {
      // Réplica de regularizarPontoCampo: cria a presença da ação com as horas da visita, marcada como regularizada; o diário fica como trilho.
      chave: 'regularizar_ponto', rotulo: 'Regularizar ponto', icone: 'acao', permissao: 'editar', visivel: (r) => !!r.checkin_em && !!r.acao_id,
      confirmar: { titulo: 'Regularizar o ponto?', texto: 'Cria a presença desta pessoa na ação, com as horas do diário. O diário não se apaga.', rotulo: 'Regularizar' },
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const e = erroRegularizarPonto({ veEquipa: veEquipa(pode), checkinEm: registro.checkin_em ? String(registro.checkin_em) : null, acaoId: registro.acao_id ? String(registro.acao_id) : null });
        if (e) falhar(e.status, e.erro);
        const presencas = servicos.store.todos('presencas_acao').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.colaborador_id === registro.colaborador_id && r.data === registro.data);
        const ja = presencas.find((r) => r.ponto_regularizado === true || r.ponto_regularizado === 1); // repetir devolve o mesmo, sem duplicar
        if (ja) return ja;
        if (presencas.some((r) => r.acao_id === registro.acao_id)) falhar(409, 'Já existe presença desta pessoa nesta ação neste dia.');
        const fechado = !!registro.checkout_em;
        return servicos.registros.criar(usuario, 'presencas_acao', { acao_id: registro.acao_id }, { porServico: true, definir: {
          colaborador_id: registro.colaborador_id, colaborador_nome: registro.colaborador_nome, acao_nome: registro.acao_nome, data: registro.data,
          status: fechado ? 'CONCLUIDO' : 'CHECKIN', checkin_em: registro.checkin_em, checkout_em: registro.checkout_em ?? null,
          ponto_regularizado: true, regularizado_de_visita_id: String(registro.id), regularizado_por_id: usuario.id, regularizado_por_nome: usuario.nome, regularizado_em: new Date().toISOString(),
        } });
      },
    },
  ],
});
