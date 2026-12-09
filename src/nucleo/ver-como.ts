// "Ver como função" (TVERCOMO): regras puras. Quem tem a permissão `ver_como` passa a ver o sistema como uma função
// de uma empresa, só em leitura, até 1 h. O estado vive na sessão do servidor (ver modulos/acesso/servidor/ver-como.ts).
import { pode } from './permissoes.ts';

/** Capacidade própria (módulo Acesso): por omissão só o administrador a tem; concede-se por função na matriz. */
export const CAPACIDADE_VER_COMO = 'ver_como';
export const ACAO_VER_COMO = 'usar';
export const DURACAO_VER_COMO_MS = 60 * 60 * 1000;
export const AUDITORIA_VER_COMO_INICIO = 'ver_como_inicio';
export const AUDITORIA_VER_COMO_FIM = 'ver_como_fim';
export const CODIGO_VER_COMO_SO_LEITURA = 'VER_COMO_SO_LEITURA';

/** Pedidos que continuam permitidos com o modo ativo, mesmo não sendo leitura: sair do modo e sair da sessão. */
const ESCRITAS_PERMITIDAS: readonly string[] = ['/api/acesso/ver-como', '/api/auth/sair'];

export interface EstadoVerComo {
  empresa_id: string;
  funcao: string;
  /** milissegundos desde 1970 */
  inicio: number;
  expira_em: number;
}

/** Expira 1 h depois do início, ou quando a sessão acaba (o que vier primeiro). */
export function criarEstado(agora: number, empresaId: string, funcao: string, sessaoExpiraEm: number): EstadoVerComo {
  return { empresa_id: empresaId, funcao, inicio: agora, expira_em: Math.min(agora + DURACAO_VER_COMO_MS, sessaoExpiraEm) };
}

export const estaAtivo = (estado: EstadoVerComo | null | undefined, agora: number): estado is EstadoVerComo => !!estado && estado.expira_em > agora;

/** Quem pode iniciar o modo: a permissão própria, e nunca já dentro do modo. */
export function podeIniciarVerComo(real: Parameters<typeof pode>[0]): boolean {
  return pode(real, ACAO_VER_COMO, CAPACIDADE_VER_COMO);
}

/** Com o modo ativo só se aceita leitura, sair do modo e sair da sessão. */
export function pedidoPermitidoEmVerComo(metodo: string, caminho: string): boolean {
  const m = metodo.toUpperCase();
  if (m === 'GET' || m === 'HEAD') return true;
  return ESCRITAS_PERMITIDAS.includes(caminho);
}

/** O utilizador tal como a função o veria: mesma pessoa, mas papel e empresa da função vista (deixa de ser administrador). */
export function comoFuncao<T extends { papel?: string; empresa_id?: string | null }>(real: T, estado: EstadoVerComo): T {
  const efetivo = { ...real, papel: estado.funcao, empresa_id: estado.empresa_id };
  reais.set(efetivo, real);
  return efetivo;
}

const reais = new WeakMap<object, object>();

/** O utilizador verdadeiro por trás de um utilizador «visto como» (ele próprio se não houver modo). */
export function usuarioReal<T extends object>(usuario: T): T {
  return (reais.get(usuario) as T | undefined) ?? usuario;
}

export const emVerComo = (usuario: object): boolean => reais.has(usuario);
