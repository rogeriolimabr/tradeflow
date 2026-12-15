// Link de gestão da empresa e pessoas da gestão (LinkGestaoEmpresaCampo / PessoaGestao): regras puras.
import { emailValido } from './acessos.ts';
import { sha256Texto } from './checkitens.ts';

export const TIPOS_LINK_GESTAO = ['GESTAO', 'CADASTRO'] as const;
export const FUNCOES_GESTAO = ['PROMOTORA', 'SUPERVISOR', 'COORDENADOR', 'GESTOR', 'RESPONSAVEL_AGENCIA'] as const;
export const ESTADOS_PESSOA_GESTAO = ['ATIVO', 'INATIVO', 'PENDENTE'] as const;
export const MAX_EMAILS_LINK = 20;

/** Token novo: 32 bytes aleatórios em hexadecimal (64 caracteres), como o formato que o Base44 exige. */
export function novoTokenGestao(): string {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Hash SHA-256 em hexadecimal; só o hash fica guardado, o token em claro nunca. */
export const hashTokenGestao = (token: string): string => sha256Texto(String(token || ''));

export const formatoTokenGestaoValido = (t: string): boolean => /^[a-f0-9]{64}$/i.test(t);

/** Lista de e-mails autorizados: minúsculas, sem repetidos, todos válidos, 1 a 20. */
// tipo-unknown: valor vindo do formulário, validado aqui (texto JSON ou lista)
export function normalizarEmailsLink(bruto: unknown): { emails: string[]; erro: string | null } {
  // tipo-unknown: resultado do JSON.parse, validado a seguir
  let lista: unknown = bruto;
  if (typeof bruto === 'string') {
    try { lista = JSON.parse(bruto || '[]'); } catch { return { emails: [], erro: 'Lista de e-mails inválida.' }; }
  }
  if (!Array.isArray(lista)) return { emails: [], erro: 'Lista de e-mails inválida.' };
  const emails: string[] = [];
  for (const e of lista) {
    const v = String(e ?? '').trim().toLowerCase();
    if (!v) continue;
    if (!emailValido(v)) return { emails: [], erro: `E-mail inválido: ${v}` };
    if (!emails.includes(v)) emails.push(v);
  }
  if (!emails.length) return { emails: [], erro: 'Indique pelo menos um e-mail autorizado.' };
  if (emails.length > MAX_EMAILS_LINK) return { emails: [], erro: `No máximo ${MAX_EMAILS_LINK} e-mails.` };
  return { emails, erro: null };
}

export type MotivoGestao = 'token_invalido' | 'token_desconhecido' | 'token_comprometido' | 'token_revogado' | 'token_expirado' | 'empresa_indisponivel' | 'email_nao_autorizado';
export type LinkGestaoParaDiagnostico = { ativo: boolean; revogado_em?: string | null; expira_em?: string | null; emails: string[] };
export type DiagnosticoGestao = { ok: true } | { ok: false; motivo: MotivoGestao; httpCode: 403; mensagem: string };

const NEGADO = (motivo: MotivoGestao, mensagem: string): DiagnosticoGestao => ({ ok: false, motivo, httpCode: 403, mensagem });

/**
 * Valida um link de gestão pela ordem do Base44 (resolveGestaoEmpresaToken): formato → hash único (0 = desconhecido, >1 = comprometido)
 * → ativo e não revogado → não expirado → empresa ativa → (com sessão) e-mail da sessão na lista, salvo administrador.
 * Toda a recusa é 403 e não devolve dados.
 */
export function diagnosticarLinkGestao(p: {
  token: string; links: LinkGestaoParaDiagnostico[]; empresaAtiva: boolean | null; agora: number; emailSessao?: string | null; ehAdmin?: boolean;
}): DiagnosticoGestao {
  if (!formatoTokenGestaoValido(p.token)) return NEGADO('token_invalido', 'Link de gestão inválido (formato do token).');
  if (!p.links.length) return NEGADO('token_desconhecido', 'Link de gestão inválido ou desconhecido.');
  if (p.links.length > 1) return NEGADO('token_comprometido', 'Link de gestão comprometido. Contacte a administração.');
  const link = p.links[0];
  if (!link) return NEGADO('token_desconhecido', 'Link de gestão inválido ou desconhecido.');
  if (!link.ativo || link.revogado_em) return NEGADO('token_revogado', 'Link de gestão revogado.');
  const expira = link.expira_em ? Date.parse(link.expira_em) : NaN;
  if (!Number.isFinite(expira) || expira <= p.agora) return NEGADO('token_expirado', 'Link de gestão expirado.');
  if (!p.empresaAtiva) return NEGADO('empresa_indisponivel', 'Empresa do link indisponível.');
  if (p.emailSessao != null) {
    const sessao = p.emailSessao.trim().toLowerCase();
    if (!link.emails.includes(sessao) && !p.ehAdmin) return NEGADO('email_nao_autorizado', 'O e-mail da sessão não é o autorizado no link de gestão.');
  }
  return { ok: true };
}

/** Pessoa da gestão: nome e e-mail válidos, função e estado das listas; um e-mail por empresa. */
export function errosPessoaGestao(d: { nome: string; email: string; funcao: string; status: string }): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.nome.trim()) e.nome = 'Indique o nome.';
  if (!emailValido(d.email)) e.email = 'E-mail inválido.';
  if (!(FUNCOES_GESTAO as readonly string[]).includes(d.funcao)) e.funcao = 'Função inválida.';
  if (!(ESTADOS_PESSOA_GESTAO as readonly string[]).includes(d.status)) e.status = 'Estado inválido.';
  return e;
}
