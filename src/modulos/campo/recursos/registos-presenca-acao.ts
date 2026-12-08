import type { ContextoAcao, Dados, ResultadoAcao, Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroFotoCheckin, erroMotivo, partesLocais } from '../presenca-acao.ts';

const ESTADOS = [op('CHECKIN', 'Em loja', 'azul'), op('CONCLUIDO', 'Concluído', 'verde'), op('SAIU_SEM_CONCLUIR', 'Saiu sem concluir', 'amarelo'), op('INCOMPLETO', 'Fecho forçado', 'vermelho')];
// Só o servidor mexe nestes campos.
const SO_SERVIDOR = ['acao_nome', 'colaborador_nome', 'data_local', 'checkin_at', 'checkin_hora_local', 'checkout_at', 'checkout_hora_local', 'status', 'forcado_por_nome', 'forcado_em'];
// Texto que o dono do registo pode escrever enquanto a visita está aberta (as ações de saída leem-no).
const ESCREVE_ABERTO = ['motivo_saida', 'justificativa_fecho'];

/**
 * Presença por ação (réplica de RegistroPresencaAcao / presencaAcao do Base44): o check-in cria o registo (um por pessoa, ação e dia),
 * só com vínculo ATIVO na ação, ação não cancelada e foto da loja (ou falha técnica indicada). Dia, hora, estado e nomes vêm do
 * servidor. O check-out nunca é bloqueado por passos em falta: `checkout` fecha CONCLUIDO, `sair_sem_concluir` exige motivo,
 * `forcar_fecho` é só da supervisão e exige justificação. Reenvio com o mesmo request_id não duplica (409).
 */
export const registosPresencaAcao = definirRecurso({
  nome: 'registos_presenca_acao',
  rotulo: 'Presença por ação',
  singular: 'Presença na ação',
  icone: 'checklist',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Check-in e check-out de cada pessoa em cada ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da pessoa', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ponto', rotulo: 'Ponto (loja)', tipo: 'texto', max: 200, lista: true },
    { nome: 'data_local', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'checkin_at', rotulo: 'Check-in', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'checkin_hora_local', rotulo: 'Hora do check-in', tipo: 'texto', max: 5, somenteLeitura: true, lista: true },
    { nome: 'checkin_lat', rotulo: 'Latitude', tipo: 'numero', min: -90, max: 90 },
    { nome: 'checkin_lng', rotulo: 'Longitude', tipo: 'numero', min: -180, max: 180 },
    { nome: 'foto_checkin_uri', rotulo: 'Foto da loja', tipo: 'texto', max: 500 },
    { nome: 'motivo_sem_foto', rotulo: 'Falha técnica da foto', tipo: 'texto', max: 40 },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 120, obrigatorio: true, oculto: true },
    { nome: 'checkout_at', rotulo: 'Check-out', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'checkout_hora_local', rotulo: 'Hora do check-out', tipo: 'texto', max: 5, somenteLeitura: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'CHECKIN', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'motivo_saida', rotulo: 'Motivo de sair sem concluir', tipo: 'texto', max: 1000 },
    { nome: 'justificativa_fecho', rotulo: 'Justificação do fecho forçado', tipo: 'texto', max: 1000 },
    { nome: 'forcado_por_nome', rotulo: 'Fechado à força por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'forcado_em', rotulo: 'Fechado à força em', tipo: 'dataHora', somenteLeitura: true },
  ],
  unicos: [['request_id']],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Presenças por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (atual) { // depois do check-in só mudam os textos de saída, e só com a visita aberta
        for (const k of Object.keys(valores)) {
          if (ESCREVE_ABERTO.includes(k) && !atual.checkout_at) continue;
          pondo(k, (atual[k] ?? null) as Valor);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      for (const k of SO_SERVIDOR) pondo(k, null);
      for (const k of ESCREVE_ABERTO) pondo(k, null);
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      if (acao.status === 'cancelada') { erros.acao_id = 'Ação indisponível.'; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      const empresa = usuario.empresa_id;
      const vinculo = servicos.store.todos('alocacoes_acao').some((r) => !r.arquivado && r.empresa_id === empresa && r.acao_id === final.acao_id && r.pessoa_id === final.colaborador_id && r.status === 'ATIVA');
      if (!vinculo) { erros.colaborador_id = 'Conta não vinculada à equipa ativa desta ação.'; return; }
      const falhaFoto = erroFotoCheckin(final.foto_checkin_uri, final.motivo_sem_foto);
      if (falhaFoto) { erros.foto_checkin_uri = falhaFoto; return; }
      const agora = new Date(); const local = partesLocais(agora);
      const jaHoje = servicos.store.todos('registos_presenca_acao').some((r) => !r.arquivado && r.empresa_id === empresa && r.acao_id === final.acao_id && r.colaborador_id === final.colaborador_id && r.data_local === local.data);
      if (jaHoje) { erros.acao_id = 'Já fez o check-in nesta ação hoje.'; return; }
      pondo('acao_nome', String(acao.nome ?? '')); pondo('colaborador_nome', String(pessoa.nome ?? ''));
      pondo('data_local', local.data); pondo('checkin_at', agora.toISOString()); pondo('checkin_hora_local', local.hora); pondo('status', 'CHECKIN');
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma presença não se arquiva.'); },
  },
  acoes: [
    { chave: 'checkout', rotulo: 'Check-out', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'CHECKIN',
      executar: (ctx) => fechar(ctx, 'CONCLUIDO', {}) },
    { chave: 'sair_sem_concluir', rotulo: 'Sair sem concluir', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => r.status === 'CHECKIN',
      executar: (ctx) => {
        const m = erroMotivo(ctx.registro.motivo_saida);
        if (m) ctx.falhar(422, m);
        return fechar(ctx, 'SAIU_SEM_CONCLUIR', {});
      } },
    { chave: 'forcar_fecho', rotulo: 'Fechar à força', icone: 'acao', permissao: 'editar', tom: 'perigo', visivel: (r) => r.status === 'CHECKIN',
      executar: (ctx) => {
        if (!veEquipa(ctx.pode)) ctx.falhar(403, 'Só a supervisão fecha uma visita à força.');
        const m = erroMotivo(ctx.registro.justificativa_fecho);
        if (m) ctx.falhar(422, 'Justificação obrigatória para fechar uma visita incompleta.');
        return fechar(ctx, 'INCOMPLETO', { forcado_por_nome: ctx.usuario.nome, forcado_em: new Date().toISOString() });
      } },
  ],
});

function fechar({ registro, usuario, servicos, falhar }: ContextoAcao, status: string, extra: Dados): ResultadoAcao {
  if (!registro.checkin_at) falhar(409, 'Faça o check-in antes do check-out.');
  if (registro.checkout_at) falhar(409, 'Esta presença já foi fechada.');
  const agora = new Date(); const local = partesLocais(agora);
  return servicos.registros.atualizar(usuario, 'registos_presenca_acao', String(registro.id), {}, { porServico: true, definir: { status, checkout_at: agora.toISOString(), checkout_hora_local: local.hora, ...extra } }) as ResultadoAcao;
}
