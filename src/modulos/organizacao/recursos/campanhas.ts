import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/permissoes.ts';

/** Trocas de estado da participação (campanhasGerir: finalistas, vencedor, desclassificar). */
export const TRANSICOES_PARTICIPACAO: Record<string, readonly string[]> = {
  RECEBIDA: ['FINALISTA', 'DESCLASSIFICADA'],
  FINALISTA: ['RECEBIDA', 'VENCEDOR', 'DESCLASSIFICADA'],
  VENCEDOR: ['FINALISTA', 'DESCLASSIFICADA'],
  DESCLASSIFICADA: [],
};

/** Finalistas = as 3 participações mais votadas, sem as desclassificadas (definir_finalistas). */
export function escolherFinalistas(partes: { id: string; votos: number; status: string }[]): string[] {
  return partes.filter((p) => p.status !== 'DESCLASSIFICADA').sort((a, b) => b.votos - a.votos).slice(0, 3).map((p) => p.id);
}

/** definir_finalistas do Base44: só campanhas de vídeo; as 3 mais votadas (sem desclassificadas) ficam FINALISTA, as restantes não desclassificadas voltam a RECEBIDA. */
export function planearFinalistas(tipo: string, partes: { id: string; votos: number; status: string }[]): { erro?: string; finalistas: string[]; recebidas: string[] } {
  if (tipo !== 'VIDEO_DICA_OURO') return { erro: 'Finalistas só em campanhas de vídeo', finalistas: [], recebidas: [] };
  const ativas = partes.filter((p) => p.status !== 'DESCLASSIFICADA').sort((a, b) => b.votos - a.votos);
  return { finalistas: ativas.slice(0, 3).map((p) => p.id), recebidas: ativas.slice(3).map((p) => p.id) };
}

/** Votar exige check-in na semana: um check diário da pessoa nos últimos 7 dias (campanhasVotar do Base44). */
// tipo-unknown: o carimbo vem de um registo genérico
export function temCheckinNaSemana(checks: { criado_em?: unknown }[], agora: Date = new Date()): boolean {
  const limite = agora.getTime() - 7 * 24 * 3600 * 1000;
  return checks.some((c) => { const t = Date.parse(String(c.criado_em ?? '')); return Number.isFinite(t) && t >= limite && t <= agora.getTime() + 3600 * 1000; });
}

/** Campanha de gamificação (CampanhaGamificacao): só a gestão cria e altera. */
export const campanhasGamificacao = definirRecurso({
  nome: 'campanhas_gamificacao',
  rotulo: 'Campanhas',
  singular: 'Campanha',
  icone: 'alvo',
  campoTitulo: 'nome',
  ordemPadrao: '-data_inicio',
  descricao: 'Campanhas de gamificação por cliente: vídeo da dica de ouro (votação) ou mais ativo (ranking).',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', obrigatorio: true, opcoes: [op('VIDEO_DICA_OURO', 'Vídeo dica de ouro', 'azul'), op('MAIS_ATIVO', 'Mais ativo', 'verde')], lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'empresas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'premio_texto', rotulo: 'Prémio', tipo: 'texto', max: 300 },
    { nome: 'premio_valor_kz', rotulo: 'Valor do prémio (Kz)', tipo: 'inteiro', min: 0, max: 100000000000, padrao: 0 },
    { nome: 'ativa', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'tag', rotulo: 'Tag na rede social', tipo: 'texto', max: 80 },
    { nome: 'criado_por', rotulo: 'Criado por', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'criado_por_id', rotulo: 'ID de quem criou', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, usuario, servicos } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (!vazio(final.data_inicio) && !vazio(final.data_fim) && String(final.data_fim) < String(final.data_inicio)) erros.data_fim = 'O fim não pode ser antes do início.';
      if (!vazio(final.cliente_id) && !ehAdmin(usuario) && final.cliente_id !== usuario.empresa_id) erros.cliente_id = 'Só pode lançar campanhas da sua própria empresa.';
      if (atual && 'tipo' in valores && valores.tipo !== atual.tipo) erros.tipo = 'O tipo da campanha não muda.';
      const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('empresas', String(final.cliente_id));
      fixar('cliente_nome', String(cliente?.nome ?? ''));
      if (!atual) { fixar('criado_por', usuario.nome ?? ''); fixar('criado_por_id', usuario.id); }
      else { fixar('criado_por', String(atual.criado_por ?? '')); fixar('criado_por_id', String(atual.criado_por_id ?? '')); }
    },
  },
});

/** Participação numa campanha de vídeo (ParticipacaoCampanha): estado e votos só do servidor. */
export const participacoesCampanha = definirRecurso({
  nome: 'participacoes_campanha',
  rotulo: 'Participações em campanhas',
  singular: 'Participação',
  icone: 'alvo',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-votos',
  descricao: 'Vídeos candidatos de uma campanha: votos, finalistas, vencedor e entrega do prémio.',
  campos: [
    { nome: 'campanha_id', rotulo: 'Campanha', tipo: 'ref', ref: 'campanhas_gamificacao', obrigatorio: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente (da campanha)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'colaborador_id', rotulo: 'ID do colaborador', tipo: 'texto', obrigatorio: true, max: 80, oculto: true },
    { nome: 'colaborador_nome', rotulo: 'Colaborador', tipo: 'texto', max: 120, lista: true },
    { nome: 'post_id', rotulo: 'Publicação', tipo: 'texto', max: 80 },
    { nome: 'semana', rotulo: 'Semana', tipo: 'texto', max: 10 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('RECEBIDA', 'Recebida', 'azul'), op('FINALISTA', 'Finalista', 'amarelo'), op('VENCEDOR', 'Vencedor', 'verde'), op('DESCLASSIFICADA', 'Desclassificada', 'cinza')], padrao: 'RECEBIDA', lista: true, filtro: true },
    { nome: 'votos', rotulo: 'Votos', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'desclassificado_motivo', rotulo: 'Motivo da desclassificação', tipo: 'texto', max: 300 },
    { nome: 'vencedor_confirmado_por', rotulo: 'Vencedor confirmado por', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'vencedor_confirmado_em', rotulo: 'Vencedor confirmado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'premio_entregue', rotulo: 'Prémio entregue', tipo: 'booleano', padrao: false },
    { nome: 'chave_unica', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 200, oculto: true },
  ],
  unicos: [['chave_unica']],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, definir } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'campanha_id' in valores && valores.campanha_id !== atual.campanha_id) erros.campanha_id = 'A campanha não muda.';
      const camp = vazio(final.campanha_id) ? null : servicos.store.obter('campanhas_gamificacao', String(final.campanha_id));
      if (!camp) erros.campanha_id = erros.campanha_id ?? 'Campanha inexistente.';
      else {
        if (camp.tipo !== 'VIDEO_DICA_OURO') erros.campanha_id = 'Candidatura só em campanhas de vídeo.';
        if (!atual && camp.ativa === false) erros.campanha_id = 'Campanha inativa.';
        fixar('cliente_id', String(camp.cliente_id));
      }
      // Votos: só o servidor os conta (a votação é um recurso à parte).
      if (!definir || !('votos' in definir)) fixar('votos', atual ? Number(atual.votos) || 0 : 0);
      // Uma candidatura por publicação; sem publicação, uma por colaborador e semana.
      fixar('chave_unica', vazio(final.post_id) ? `${final.campanha_id}|${final.colaborador_id}|${final.semana ?? ''}` : `${final.campanha_id}|post|${final.post_id}`);
      if (!atual) { fixar('status', 'RECEBIDA'); fixar('premio_entregue', false); fixar('vencedor_confirmado_por', null); fixar('vencedor_confirmado_em', null); return; }
      const de = String(atual.status); const para = String(final.status);
      if (de !== para && !TRANSICOES_PARTICIPACAO[de]?.includes(para)) erros.status = `Não se passa de ${de} a ${para}.`;
      if (para === 'DESCLASSIFICADA' && de !== 'DESCLASSIFICADA' && vazio(final.desclassificado_motivo)) erros.desclassificado_motivo = 'Indique o motivo da desclassificação.';
      if (para !== 'VENCEDOR' && final.premio_entregue === true) erros.premio_entregue = 'Só o vencedor pode ter prémio entregue.';
      if (para === 'VENCEDOR' && de !== 'VENCEDOR') {
        fixar('vencedor_confirmado_por', ctx.usuario.nome ?? ''); fixar('vencedor_confirmado_em', new Date().toISOString());
        // Só um vencedor por campanha: o anterior volta a finalista.
        for (const o of servicos.registros.filtrar(ctx.usuario, 'participacoes_campanha', { campanha_id: String(final.campanha_id), status: 'VENCEDOR' })) {
          if (o.id !== atual.id) servicos.registros.atualizar(ctx.usuario, 'participacoes_campanha', String(o.id), { status: 'FINALISTA' }, { porServico: true });
        }
      } else if (para === 'VENCEDOR') { fixar('vencedor_confirmado_por', String(atual.vencedor_confirmado_por ?? '')); fixar('vencedor_confirmado_em', String(atual.vencedor_confirmado_em ?? '')); }
      else { fixar('vencedor_confirmado_por', null); fixar('vencedor_confirmado_em', null); }
    },
  },
});

/** Voto (VotoCampanha): um por conta e campanha; quem vota vem da sessão; soma no total da participação. */
export const votosCampanha = definirRecurso({
  nome: 'votos_campanha',
  rotulo: 'Votos em campanhas',
  singular: 'Voto',
  icone: 'alvo',
  campoTitulo: 'votante_nome',
  ordemPadrao: '-data',
  descricao: 'Votos dos colaboradores nos vídeos de uma campanha.',
  campos: [
    { nome: 'campanha_id', rotulo: 'Campanha', tipo: 'ref', ref: 'campanhas_gamificacao', obrigatorio: true, filtro: true },
    { nome: 'participacao_id', rotulo: 'Participação', tipo: 'ref', ref: 'participacoes_campanha', obrigatorio: true },
    { nome: 'votante_id', rotulo: 'ID do votante', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'votante_nome', rotulo: 'Votante', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'cliente_id', rotulo: 'Cliente (da campanha)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'data', rotulo: 'Data do voto', tipo: 'data', somenteLeitura: true, lista: true },
    { nome: 'chave_unica', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 200, oculto: true },
  ],
  unicos: [['chave_unica']],
  // Gestão vê todos os votos; cada um vê só o seu.
  escopo: (registro, { usuario, pode }) => pode('ver_todos', 'votos_campanha') || registro.votante_id === usuario.id,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, usuario, servicos } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) { erros.campanha_id = 'O voto não se altera.'; return; }
      const camp = vazio(final.campanha_id) ? null : servicos.store.obter('campanhas_gamificacao', String(final.campanha_id));
      const part = vazio(final.participacao_id) ? null : servicos.store.obter('participacoes_campanha', String(final.participacao_id));
      if (!camp) { erros.campanha_id = 'Campanha inexistente.'; return; }
      if (camp.ativa === false) erros.campanha_id = 'Campanha inativa.';
      if (camp.tipo !== 'VIDEO_DICA_OURO') erros.campanha_id = 'Votação só em campanhas de vídeo.';
      if (!ehAdmin(usuario) && camp.cliente_id !== usuario.empresa_id) erros.campanha_id = 'Só pode votar em campanhas da sua empresa.';
      if (!part || part.campanha_id !== camp.id) erros.participacao_id = 'Participação inválida.';
      else if (part.status === 'DESCLASSIFICADA') erros.participacao_id = 'Participação desclassificada.';
      if (camp && !erros.campanha_id) {
        // Só quem fez check-in esta semana vota; conta os checks da própria pessoa (sem escopo do utilizador).
        const checks = servicos.store.pagina('checks_diarios', { filtros: { criado_por: usuario.id, arquivado: 0 }, ordem: '-criado_em', limite: 20 }).itens;
        if (!temCheckinNaSemana(checks)) erros.campanha_id = 'Precisa de ter check-in esta semana para votar.';
      }
      fixar('votante_id', usuario.id); fixar('votante_nome', usuario.nome ?? ''); fixar('cliente_id', String(camp.cliente_id));
      fixar('data', new Date().toISOString().slice(0, 10));
      // Um voto por conta e campanha.
      fixar('chave_unica', `${final.campanha_id}|${usuario.id}`);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um voto não se apaga.'); },
    depois(ctx) {
      if (ctx.acao !== 'criar') return;
      const pid = String(ctx.registro.participacao_id ?? '');
      // Contagem sem escopo do utilizador: o total é de todos os votos da participação.
      const n = ctx.servicos.store.pagina('votos_campanha', { filtros: { participacao_id: pid, arquivado: 0 }, limite: 1 }).total;
      ctx.servicos.registros.atualizar(ctx.usuario, 'participacoes_campanha', pid, {}, { porServico: true, definir: { votos: n } });
    },
  },
});
