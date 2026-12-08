// Validação pública dos links das ações (réplica de validar_campo/cliente/inscricao de gerirLinksAcao): sem sessão, só com o token.
// Devolve o estado do link (200/401/410), regista cada acesso no log e conta os acessos válidos. Nunca devolve dados da empresa.
import type { Registro, Usuario, Valor } from '../../../nucleo/tipos.ts';
import { contadoresDoAcesso, diagnosticarLink, resultadoDeMotivo, type ResultadoAcesso } from '../links-acao.ts';
import { dataDeLuanda } from '../regras.js';

type Servicos = {
  store: { todos(recurso: string): Registro[]; obter(recurso: string, id: string): Registro | null | undefined };
  registros: {
    criar(u: Usuario, r: string, d: Record<string, Valor>, o?: { porServico?: boolean }): object;
    atualizar(u: Usuario, r: string, id: string, d: Record<string, Valor>, o?: { porServico?: boolean; definir?: Record<string, Valor> }): object;
  };
};
export type PedidoLink = { token: string; tipo: 'INSCRICAO' | 'CAMPO' | 'CLIENTE'; identificador?: string; nome?: string; ip?: string; user_agent?: string; timezone?: string; device?: string };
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
  return { validarLinkAcao: validarLink };
}
