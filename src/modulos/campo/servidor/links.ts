// Validação pública dos links das ações (réplica de validar_campo/cliente/inscricao de gerirLinksAcao): sem sessão, só com o token.
// Devolve o estado do link (200/401/410), regista cada acesso no log e conta os acessos válidos. Nunca devolve dados da empresa.
import type { Registro, Usuario, Valor } from '../../../nucleo/tipos.ts';
import { contadoresDoAcesso, decidirInscricao, diagnosticarLink, emailDeInscricao, erroDeInscricao, estadoDaInscricao, resultadoDeMotivo, type ResultadoAcesso } from '../links-acao.ts';
import { dataDeLuanda } from '../regras.js';

type Servicos = {
  store: { todos(recurso: string): Registro[]; obter(recurso: string, id: string): Registro | null | undefined };
  registros: {
    criar(u: Usuario, r: string, d: Record<string, Valor>, o?: { porServico?: boolean }): object;
    atualizar(u: Usuario, r: string, id: string, d: Record<string, Valor>, o?: { porServico?: boolean; definir?: Record<string, Valor> }): object;
  };
};
export type PedidoLink = { token: string; tipo: 'INSCRICAO' | 'CAMPO' | 'CLIENTE'; identificador?: string; nome?: string; ip?: string; user_agent?: string; timezone?: string; device?: string };
export type PedidoInscricao = { token: string; nome?: string; email?: string; telefone?: string; ip?: string; user_agent?: string; timezone?: string; device?: string };
export type RespostaLink = { httpCode: 200 | 401 | 410; motivo: string | null; mensagem: string; acao: { id: string; nome: string } | null };

const corta = (v: string | undefined, n: number): string | null => (v ? v.slice(0, n) : null);

export function criarLinks({ store, registros }: Servicos) {
  function validarLink(pedido: PedidoLink, hoje: string = dataDeLuanda()): RespostaLink {
    const token = String(pedido.token ?? '').trim();
    const link = token ? store.todos('links_acao').find((l) => !l.arquivado && l.token === token) : undefined;
    // Token desconhecido: não há empresa a que ligar o registo, responde 401 sem gravar nada.
    if (!link) return { httpCode: 401, motivo: 'link_invalido', mensagem: 'Link inválido.', acao: null };
    const acaoReg = store.obter('acoes_campo', String(link.acao_id)) ?? null;
    // Um link de outro tipo não abre esta porta: conta como inválido (não revela que o token existe).
    const diag = link.tipo !== pedido.tipo
      ? { motivo: 'link_invalido' as const, httpCode: 401 as const, mensagem: 'Link inválido.' }
      : diagnosticarLink({ ativo: link.ativo === true, acao_id: String(link.acao_id) }, acaoReg ? { status: acaoReg.status as string | null, data_fim: acaoReg.data_fim as string | null } : null, hoje);
    const resultado: ResultadoAcesso = diag.motivo ? resultadoDeMotivo(diag.motivo) : 'SESSAO_ABERTA';
    const sistema: Usuario = { id: 'sistema-links', nome: 'Link público', papel: 'gestor', ativo: true, empresa_id: link.empresa_id as string };
    const agora = new Date().toISOString();
    registros.criar(sistema, 'log_acessos_link', {
      link_id: String(link.id), token, acao_id: String(link.acao_id), acao_nome: String(link.acao_nome ?? ''), tipo: String(link.tipo),
      identificador: corta(pedido.identificador, 240), nome: corta(pedido.nome, 180), ip: corta(pedido.ip, 64), user_agent: corta(pedido.user_agent, 300),
      timezone: corta(pedido.timezone, 80), device: corta(pedido.device, 20), resultado,
    }, { porServico: true });
    if (!diag.motivo) {
      const c = contadoresDoAcesso(link.acessos as number | null, pedido.identificador || 'anónimo', agora);
      registros.atualizar(sistema, 'links_acao', String(link.id), {}, { porServico: true, definir: c });
    }
    return { httpCode: diag.httpCode, motivo: diag.motivo, mensagem: diag.mensagem, acao: diag.motivo || !acaoReg ? null : { id: String(acaoReg.id), nome: String(acaoReg.nome ?? '') } };
  }
  // tipo-unknown: o telefone vem do pedido público sem tipo garantido; o indicativo (+244) é ignorado (últimos 9 dígitos)
  const soDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-9);

  /** Ficha da pessoa na empresa do link: pelo telefone (como no Base44) e, sem telefone igual, pelo e-mail. */
  function fichaDe(empresaId: string, telefone: string, email: string): Registro | null {
    const doLado = store.todos('colaboradores').filter((c) => !c.arquivado && c.empresa_id === empresaId);
    const tel = soDigitos(telefone);
    return (tel ? doLado.find((c) => soDigitos(c.telefone) === tel) : undefined) ?? (email ? doLado.find((c) => String(c.email ?? '').trim().toLowerCase() === email) : undefined) ?? null;
  }

  /** Alocações da pessoa (vínculos): `daAcao` são as desta ação, `outros` as abertas noutras ações. */
  function vinculosDe(empresaId: string, pessoaId: string | null, acaoId: string) {
    const todos = pessoaId ? store.todos('alocacoes_acao').filter((a) => !a.arquivado && a.empresa_id === empresaId && a.pessoa_id === pessoaId) : [];
    return {
      daAcao: todos.filter((a) => a.acao_id === acaoId).map((a) => ({ status: String(a.status) })),
      outros: todos.filter((a) => a.acao_id !== acaoId && a.status !== 'ENCERRADA').map((a) => ({ acao_nome: String(store.obter('acoes_campo', String(a.acao_id))?.nome ?? '') })),
    };
  }

  /** Réplica de status_inscricao: só diz se a pessoa está inscrita/liberada nesta ação; nunca devolve dados da ficha. */
  function estadoInscricao(pedido: PedidoInscricao, hoje: string = dataDeLuanda()) {
    const r = validarLink({ ...pedido, tipo: 'INSCRICAO', identificador: pedido.email }, hoje);
    if (r.httpCode !== 200 || !r.acao) return { ...r, inscrito: false, liberado: false };
    const link = store.todos('links_acao').find((l) => !l.arquivado && l.token === pedido.token.trim());
    const empresaId = String(link?.empresa_id);
    const ficha = fichaDe(empresaId, pedido.telefone ?? '', emailDeInscricao(pedido.email));
    const v = vinculosDe(empresaId, ficha ? String(ficha.id) : null, r.acao.id);
    return { ...r, ...estadoDaInscricao(ficha ? { status: ficha.status === 'ATIVO' ? 'ativa' : 'inativa' } : null, v.daAcao) };
  }

  /** Réplica de inscrever: valida o link, decide (409/RESERVA/mantém) e só cria ficha e vínculo RESERVA quando a decisão o manda. */
  function inscrever(pedido: PedidoInscricao, hoje: string = dataDeLuanda()) {
    const r = validarLink({ ...pedido, tipo: 'INSCRICAO', identificador: pedido.email }, hoje);
    if (r.httpCode !== 200 || !r.acao) return { httpCode: r.httpCode, resultado: r.motivo, mensagem: r.mensagem, liberado: false };
    const falha = erroDeInscricao(pedido);
    if (falha) return { httpCode: 400 as const, resultado: 'DADOS_INVALIDOS', mensagem: falha, liberado: false };
    const link = store.todos('links_acao').find((l) => !l.arquivado && l.token === pedido.token.trim());
    const empresaId = String(link?.empresa_id);
    const email = emailDeInscricao(pedido.email);
    const ficha = fichaDe(empresaId, pedido.telefone ?? '', email);
    const v = vinculosDe(empresaId, ficha ? String(ficha.id) : null, r.acao.id);
    const decisao = decidirInscricao(email, ficha ? { email: String(ficha.email ?? '') } : null, v.daAcao, v.outros);
    if (decisao.tipo === 'RECUSAR') return { httpCode: decisao.httpCode, resultado: decisao.resultado, mensagem: decisao.erro, liberado: false };
    if (decisao.tipo === 'CRIAR_RESERVA') {
      const sistema: Usuario = { id: 'sistema-inscricao', nome: 'Inscrição pública', papel: 'gestor', ativo: true, empresa_id: empresaId };
      const pessoa = ficha ?? registros.criar(sistema, 'colaboradores', { nome: String(pedido.nome).trim().slice(0, 100), funcao: 'PROMOTOR', status: 'ATIVO', telefone: corta(pedido.telefone, 40), email }, { porServico: true }) as Registro;
      registros.criar(sistema, 'alocacoes_acao', { acao_id: r.acao.id, pessoa_tipo: 'PROMOTORA', pessoa_id: String(pessoa.id), status: 'RESERVA' }, { porServico: true });
    }
    return { httpCode: decisao.httpCode, resultado: decisao.resultado, mensagem: decisao.mensagem, liberado: decisao.liberado };
  }
  return { validarLinkAcao: validarLink, estadoInscricaoAcao: estadoInscricao, inscreverAcao: inscrever };
}
