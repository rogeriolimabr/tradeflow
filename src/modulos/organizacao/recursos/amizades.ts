import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import type { DefAcao } from '../../../nucleo/tipos.ts';

/** Chave única do par: os dois IDs ordenados e unidos por «|» (igual ao par_chave do Base44). */
export function parChave(a: string, b: string): string { return [a, b].sort().join('|'); }

type Estado = 'PENDENTE' | 'ACEITE' | 'RECUSADA' | 'CANCELADA' | 'BLOQUEADA';
type Acao = 'aceitar' | 'recusar' | 'cancelar' | 'desfazer';
/** Transição de uma amizade: devolve o novo estado, ou o motivo da recusa (regra pura, réplica de amizadesRedeSocial). */
export function transicaoAmizade(estado: string, acao: Acao, ehDestinatario: boolean, ehSolicitante: boolean): { novo: Estado } | { erro: string } {
  if (acao === 'aceitar' || acao === 'recusar') {
    if (!ehDestinatario || estado !== 'PENDENTE') return { erro: 'Este pedido já foi respondido.' };
    return { novo: acao === 'aceitar' ? 'ACEITE' : 'RECUSADA' };
  }
  if (acao === 'cancelar') {
    if (!ehSolicitante || estado !== 'PENDENTE') return { erro: 'Só podes cancelar um pedido que enviaste.' };
    return { novo: 'CANCELADA' };
  }
  if (estado !== 'ACEITE') return { erro: 'Não são amigos.' };
  return { novo: 'CANCELADA' };
}

const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('ACEITE', 'Aceite', 'verde'), op('RECUSADA', 'Recusada', 'vermelho'), op('CANCELADA', 'Cancelada', 'cinza'), op('BLOQUEADA', 'Bloqueada', 'vermelho')];

/**
 * Amizade da rede social interna (réplica de AmizadeRedeSocial / amizadesRedeSocial do Base44). Só dentro da mesma empresa;
 * um registo por par (par_chave); solicitante do servidor; o estado só muda pelas ações aceitar/recusar (destinatário),
 * cancelar (solicitante) e desfazer (qualquer das duas pessoas); pedido recusado/cancelado reenvia-se pela ação `reenviar`
 * (reutiliza o registo); só as duas pessoas e a gestão (ver_todos) veem o registo.
 */
export const amizadesRedeSocial = definirRecurso({
  nome: 'amizades_rede_social',
  rotulo: 'Amizades',
  singular: 'Amizade',
  icone: 'documento',
  campoTitulo: 'destinatario_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de amizade e amigos na rede social interna (dentro da mesma empresa).',
  campos: [
    { nome: 'destinatario_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'usuarios', obrigatorio: true, filtro: true },
    { nome: 'destinatario_nome', rotulo: 'Nome da pessoa', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'solicitante_id', rotulo: 'ID de quem pediu', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'solicitante_nome', rotulo: 'Quem pediu', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'par_chave', rotulo: 'Chave do par', tipo: 'texto', somenteLeitura: true, max: 200 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'mensagem', rotulo: 'Mensagem', tipo: 'texto', max: 300 },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [op('BUSCA', 'Busca'), op('SUGESTAO', 'Sugestão'), op('PERFIL', 'Perfil')], padrao: 'BUSCA' },
    { nome: 'respondida_em', rotulo: 'Respondida em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'respondida_por', rotulo: 'Respondida por', tipo: 'texto', somenteLeitura: true, max: 80 },
  ],
  unicos: [['par_chave']],
  escopo: (r, { usuario, pode }) => pode('ver_todos', 'amizades_rede_social') || r.solicitante_id === usuario.id || r.destinatario_id === usuario.id,
  regras: {
    antesDeGravar({ usuario, atual, valores, final, servicos, erros, falhar, definir }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        if ('status' in definir) return; // ações (serviço)
        falhar(409, 'O estado da amizade muda pelas ações aceitar, recusar, cancelar ou desfazer.');
        return;
      }
      const destino = String(final.destinatario_id ?? '');
      if (destino === usuario.id) { erros.destinatario_id = 'Não podes pedir amizade a ti próprio.'; return; }
      const u = servicos.store.obter('usuarios', destino);
      if (!u || u.ativo === false || u.ativo === 0) { erros.destinatario_id = 'Esta pessoa não tem conta ativa.'; return; }
      const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
      if (String(u.empresa_id ?? '') !== empresa) { erros.destinatario_id = 'A amizade só é possível dentro da mesma empresa.'; return; }
      const chave = parChave(usuario.id, destino);
      const ex = servicos.store.todos('amizades_rede_social').find((a) => a.par_chave === chave && !a.arquivado);
      if (ex) {
        if (ex.status === 'ACEITE') return falhar(409, 'Já são amigos.');
        if (ex.status === 'BLOQUEADA') return falhar(403, 'Não é possível enviar pedido a esta pessoa.');
        if (ex.status === 'PENDENTE') return falhar(409, ex.solicitante_id === usuario.id ? 'Pedido já enviado.' : 'Esta pessoa já te enviou um pedido: aceita-o.');
        return falhar(409, 'Já existe um registo deste par: usa a ação «Reenviar pedido».');
      }
      fixar('par_chave', chave); fixar('solicitante_id', usuario.id); fixar('solicitante_nome', usuario.nome ?? null);
      fixar('destinatario_nome', String(u.nome ?? '') || null); fixar('status', 'PENDENTE');
      fixar('respondida_em', null); fixar('respondida_por', null);
    },
  },
  acoes: [...(['aceitar', 'recusar', 'cancelar', 'desfazer'] as const).map((chave): DefAcao => ({
    chave, rotulo: { aceitar: 'Aceitar', recusar: 'Recusar', cancelar: 'Cancelar pedido', desfazer: 'Desfazer amizade' }[chave], icone: 'acao', permissao: 'editar',
    executar: ({ registro, usuario, servicos }) => {
      const t = transicaoAmizade(String(registro.status), chave, registro.destinatario_id === usuario.id, registro.solicitante_id === usuario.id);
      if ('erro' in t) throw Object.assign(new Error(t.erro), { status: 409 });
      if (chave === 'desfazer' && registro.solicitante_id !== usuario.id && registro.destinatario_id !== usuario.id) throw Object.assign(new Error('Só uma das duas pessoas desfaz a amizade.'), { status: 403 });
      return servicos.registros.atualizar(usuario, 'amizades_rede_social', String(registro.id), {}, { porServico: true, definir: { status: t.novo, respondida_em: new Date().toISOString(), respondida_por: usuario.id } });
    },
  })), {
    chave: 'reenviar', rotulo: 'Reenviar pedido', icone: 'acao', permissao: 'editar',
    executar: ({ registro, usuario, servicos }) => {
      if (registro.status !== 'RECUSADA' && registro.status !== 'CANCELADA') throw Object.assign(new Error('Só se reenvia um pedido recusado ou cancelado.'), { status: 409 });
      if (registro.solicitante_id !== usuario.id && registro.destinatario_id !== usuario.id) throw Object.assign(new Error('Só uma das duas pessoas reenvia o pedido.'), { status: 403 });
      const destino = registro.solicitante_id === usuario.id ? registro.destinatario_id : registro.solicitante_id;
      const nomeDestino = registro.solicitante_id === usuario.id ? registro.destinatario_nome : registro.solicitante_nome;
      return servicos.registros.atualizar(usuario, 'amizades_rede_social', String(registro.id), {}, { porServico: true, definir: { status: 'PENDENTE', solicitante_id: usuario.id, solicitante_nome: usuario.nome ?? null, destinatario_id: String(destino), destinatario_nome: nomeDestino ?? null, respondida_em: null, respondida_por: null } });
    },
  }],
});
