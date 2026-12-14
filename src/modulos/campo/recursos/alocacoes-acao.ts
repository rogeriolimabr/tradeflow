import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { erroAbandono, erroSubstituicao, jaAtivaNaAcao, justificativaAbandono, motivoPerdaAbandono, TIPOS_ALOCACAO } from '../alocacoes.ts';
import { saldoPromotora } from '../cupoes.ts';

const TIPOS = [op('PROMOTORA', 'Promotora', 'verde'), op('SUPERVISOR', 'Supervisor', 'azul'), op('COORDENADOR', 'Coordenador', 'roxo'), op('GESTOR', 'Gestor', 'roxo'), op('RESPONSAVEL_AGENCIA', 'Responsável da agência', 'amarelo')];
const ESTADOS = [op('ATIVA', 'Ativa', 'verde'), op('RESERVA', 'Reserva', 'amarelo'), op('ENCERRADA', 'Encerrada', 'cinza')];
const SO_SERVIDOR = ['pessoa_nome', 'substituido_por_alocacao_id', 'substituido_em', 'abandono_presencas_fechadas', 'abandono_cupoes_perdidos', 'abandono_trocas_em_revisao'];

/**
 * Alocação de pessoas a ações (réplica de AlocacaoAcao e substituirEquipeCampo): uma pessoa só tem um vínculo ATIVO por ação;
 * o nome vem do colaborador; a pessoa tem de estar ativa; substituir = criar o vínculo novo com `substitui_alocacao_id` e
 * motivo (mesma ação e função, outra pessoa); o antigo fecha (ENCERRADA, substituído por/em do servidor) e fica no histórico.
 */
export const alocacoesAcao = definirRecurso({
  nome: 'alocacoes_acao',
  rotulo: 'Alocações às ações',
  singular: 'Alocação',
  icone: 'equipa',
  campoTitulo: 'pessoa_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Quem está alocado a cada ação, com função, período e ponto principal; a substituição preserva o histórico.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'pessoa_tipo', rotulo: 'Função', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'pessoa_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome', tipo: 'texto', max: 120, lista: true, somenteLeitura: true },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', lista: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'ATIVA', lista: true, filtro: true },
    { nome: 'principal', rotulo: 'Principal', tipo: 'booleano', padrao: false },
    { nome: 'ponto_principal', rotulo: 'Ponto principal', tipo: 'texto', max: 120 },
    { nome: 'turno', rotulo: 'Turno', tipo: 'texto', max: 40 },
    { nome: 'horario_inicio', rotulo: 'Hora de início', tipo: 'texto', max: 5 },
    { nome: 'horario_fim', rotulo: 'Hora de fim', tipo: 'texto', max: 5 },
    { nome: 'deslocamento_autorizado', rotulo: 'Deslocamento autorizado', tipo: 'booleano', padrao: false },
    { nome: 'ponto_deslocamento', rotulo: 'Ponto de deslocamento', tipo: 'texto', max: 120 },
    { nome: 'data_deslocamento', rotulo: 'Data do deslocamento', tipo: 'data' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
    { nome: 'substitui_alocacao_id', rotulo: 'Substitui a alocação', tipo: 'ref', ref: 'alocacoes_acao' },
    { nome: 'motivo_substituicao', rotulo: 'Motivo da substituição', tipo: 'texto', max: 1000 },
    { nome: 'abandono', rotulo: 'Substituição por abandono', tipo: 'booleano', padrao: false },
    { nome: 'abandono_presencas_fechadas', rotulo: 'Presenças fechadas (abandono)', tipo: 'numero', min: 0, somenteLeitura: true },
    { nome: 'abandono_cupoes_perdidos', rotulo: 'Cupões perdidos (abandono)', tipo: 'numero', min: 0, somenteLeitura: true },
    { nome: 'abandono_trocas_em_revisao', rotulo: 'Trocas em revisão (abandono)', tipo: 'numero', min: 0, somenteLeitura: true },
    { nome: 'substituido_por_alocacao_id', rotulo: 'Substituída por', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'substituido_em', rotulo: 'Substituída em', tipo: 'dataHora', somenteLeitura: true },
  ],
  validar: (r) => {
    const erros: Record<string, string> = {};
    const ini = String(r.data_inicio ?? ''); const fim = String(r.data_fim ?? '');
    if (ini && fim && fim < ini) erros.data_fim = 'A data de fim não pode ser anterior à de início.';
    return erros;
  },
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, (atual?.[k] ?? null) as Valor);
      if (!(TIPOS_ALOCACAO as readonly string[]).includes(String(final.pessoa_tipo))) { erros.pessoa_tipo = 'Função inválida.'; return; }
      if (atual) {
        if (atual.substituido_por_alocacao_id) { erros.status = 'Vínculo substituído: o histórico é preservado e não se altera.'; return; }
        if (final.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
        if (final.pessoa_id !== atual.pessoa_id) { erros.pessoa_id = 'Para trocar de pessoa use a substituição.'; return; }
        if ('abandono' in valores) pondo('abandono', atual.abandono === true);
        if ('substitui_alocacao_id' in valores && valores.substitui_alocacao_id !== atual.substitui_alocacao_id) { erros.substitui_alocacao_id = 'A substituição define-se só na criação.'; return; }
      } else if (final.status === 'ENCERRADA') { erros.status = 'Uma alocação nova não nasce encerrada.'; return; }
      const eAband = erroAbandono(final.abandono === true, !!final.substitui_alocacao_id, String(final.pessoa_tipo));
      if (eAband) { erros.abandono = eAband; return; }
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.pessoa_id)); } catch { erros.pessoa_id = 'Pessoa inexistente.'; return; }
      if (!atual && pessoa.status !== 'ATIVO') { erros.pessoa_id = 'A pessoa alocada precisa de estar ativa.'; return; }
      pondo('pessoa_nome', String(pessoa.nome ?? ''));
      if (!atual && final.substitui_alocacao_id) pondo('status', 'ATIVA');
      const todos = servicos.store.todos('alocacoes_acao').filter((r) => !r.arquivado && r.empresa_id === (atual?.empresa_id ?? usuario.empresa_id));
      if (jaAtivaNaAcao(todos, { acao_id: final.acao_id, pessoa_tipo: final.pessoa_tipo, pessoa_id: final.pessoa_id, status: final.status }, atual?.id)) { erros.pessoa_id = 'Esta pessoa já está ativa na ação.'; return; }
      if (!atual && final.substitui_alocacao_id) {
        const antigo = todos.find((r) => r.id === final.substitui_alocacao_id) ?? null;
        const falha = erroSubstituicao(antigo, { acao_id: final.acao_id, pessoa_tipo: final.pessoa_tipo, pessoa_id: final.pessoa_id, status: final.status }, String(final.motivo_substituicao ?? ''));
        if (falha) { erros[falha.campo] = falha.mensagem; return; }
        if (antigo) for (const k of ['data_inicio', 'data_fim', 'ponto_principal', 'turno', 'horario_inicio', 'horario_fim'] as const) {
          if (!final[k] && antigo[k]) pondo(k, antigo[k] as Valor);
        }
        if (antigo && final.principal !== true) pondo('principal', antigo.principal === true);
      } else if (!atual) { pondo('motivo_substituicao', null); }
    },
    depois({ acao, registro, servicos, usuario }) {
      if (acao !== 'criar' || !registro.substitui_alocacao_id) return;
      servicos.registros.atualizar(usuario, 'alocacoes_acao', String(registro.substitui_alocacao_id), {}, {
        porServico: true,
        definir: { status: 'ENCERRADA', substituido_por_alocacao_id: String(registro.id), motivo_substituicao: String(registro.motivo_substituicao ?? ''), substituido_em: new Date().toISOString() },
      });
      if (registro.abandono !== true) return;
      // Abandono: fecha o dia aberto, baixa como PERDA os cupões físicos que levou e conta as trocas por rever (não mexe nos blocos da loja).
      const antigo = servicos.store.todos('alocacoes_acao').find((r) => r.id === registro.substitui_alocacao_id);
      if (!antigo) return;
      const motivo = String(registro.motivo_substituicao ?? '');
      const agora = new Date().toISOString();
      const abertas = servicos.store.todos('presencas_acao').filter((p) => !p.arquivado && p.empresa_id === registro.empresa_id && p.acao_id === registro.acao_id && p.colaborador_id === antigo.pessoa_id && p.status === 'CHECKIN');
      for (const p of abertas) {
        servicos.registros.atualizar(usuario, 'presencas_acao', String(p.id), {}, { porServico: true, definir: {
          status: 'INCOMPLETO', checkout_em: agora, checkout_com_pendencias: false, forcado_por_id: usuario.id, forcado_por_nome: usuario.nome, forcado_em: agora,
          justificativa_fecho: justificativaAbandono(motivo).slice(0, 1000),
        } });
      }
      const movs = servicos.store.todos('movimentos_cupao').filter((m) => !m.arquivado && m.empresa_id === registro.empresa_id && m.acao_id === registro.acao_id && m.promotora_id === antigo.pessoa_id)
        .map((m) => ({ id: String(m.id), tipo: String(m.tipo), loja: '', promotora_id: String(m.promotora_id), saldo_delta: Number(m.saldo_delta) || 0 }));
      const saldo = Math.floor(saldoPromotora(movs, [String(antigo.pessoa_id)]));
      if (saldo > 0) {
        servicos.registros.criar(usuario, 'movimentos_cupao', { acao_id: registro.acao_id, tipo: 'PERDA', promotora_id: antigo.pessoa_id, loja_nome: antigo.ponto_principal ?? null, quantidade: saldo, motivo: motivoPerdaAbandono(motivo).slice(0, 1000) });
      }
      const trocas = servicos.store.todos('participantes_voucher').filter((v) => !v.arquivado && v.empresa_id === registro.empresa_id && v.acao_id === registro.acao_id && v.colaborador_id === antigo.pessoa_id && v.estado_troca === 'EM_REVISAO').length;
      servicos.registros.atualizar(usuario, 'alocacoes_acao', String(registro.id), {}, { porServico: true, definir: { abandono_presencas_fechadas: abertas.length, abandono_cupoes_perdidos: saldo > 0 ? saldo : 0, abandono_trocas_em_revisao: trocas } });
    },
  },
});
