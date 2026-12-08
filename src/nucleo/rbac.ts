// RBAC configurável (TRBACa): regras puras. Funções e permissões são dados por empresa; as matrizes dos módulos
// (registro.ts) passam a ser só a sugestão inicial. Nenhum nome de papel fica fixo aqui, exceto o superusuário.
// A ligação ao servidor (recurso, auditoria, pode()) vem nos passos seguintes.
import { ehAdmin } from './papel.ts';

/** recurso ou capacidade → ações permitidas. */
export type MatrizFuncao = Readonly<Record<string, readonly string[]>>;
/** chave da função → a sua matriz. */
export type MatrizEmpresa = Readonly<Record<string, MatrizFuncao>>;

export interface UsuarioRbac {
  papel?: string;
  empresa_id?: string | null;
  ativo?: boolean;
}

/** Capacidade que permite editar funções e permissões; nunca pode desaparecer de uma empresa. */
export const CAPACIDADE_GERIR_FUNCOES = 'gerir_funcoes';

const CHAVE_FUNCAO = /^[a-z][a-z0-9_]{1,39}$/;

/** Sugestão inicial para uma empresa nova: cópia profunda da matriz dos módulos. */
export function sugestaoInicial(base: MatrizEmpresa): Record<string, Record<string, string[]>> {
  const copia: Record<string, Record<string, string[]>> = {};
  for (const [funcao, mapa] of Object.entries(base)) {
    copia[funcao] = {};
    for (const [chave, acoes] of Object.entries(mapa)) (copia[funcao] as Record<string, string[]>)[chave] = [...acoes];
  }
  return copia;
}

/** Decisão única: a matriz da empresa manda; o superusuário passa sempre; excluir só ele. */
export function podeComMatriz(usuario: UsuarioRbac | null | undefined, acao: string, chave: string, matriz: MatrizEmpresa): boolean {
  if (!usuario || usuario.ativo === false) return false;
  if (ehAdmin(usuario)) return true;
  if (acao === 'excluir') return false;
  if (!usuario.empresa_id || !usuario.papel) return false;
  if (!Object.hasOwn(matriz, usuario.papel)) return false;
  const mapa = matriz[usuario.papel] ?? {};
  if (!Object.hasOwn(mapa, chave)) return false;
  return (mapa[chave] ?? []).includes(acao);
}

export interface CatalogoPermissoes {
  /** recurso ou capacidade → ações que existem. */
  readonly [chave: string]: readonly string[];
}

/** Valida uma matriz editada pelo cliente. Devolve mensagens por função/chave; vazio = válida. */
// tipo-unknown: entrada vinda do cliente, validada aqui dentro
export function validarMatriz(entrada: unknown, catalogo: CatalogoPermissoes): string[] {
  const erros: string[] = [];
  if (typeof entrada !== 'object' || entrada === null || Array.isArray(entrada)) return ['A matriz tem de ser um objeto função → permissões.'];
  const funcoes = Object.entries(entrada);
  if (funcoes.length > 50) erros.push('No máximo 50 funções por empresa.');
  for (const [funcao, mapa] of funcoes) {
    if (!CHAVE_FUNCAO.test(funcao)) { erros.push(`Função «${funcao}»: use 2 a 40 letras minúsculas, dígitos ou _, a começar por letra.`); continue; }
    if (funcao === 'admin') { erros.push('A função «admin» é do sistema e não se configura.'); continue; }
    if (typeof mapa !== 'object' || mapa === null || Array.isArray(mapa)) { erros.push(`Função «${funcao}»: permissões inválidas.`); continue; }
    for (const [chave, acoes] of Object.entries(mapa)) {
      if (!Object.hasOwn(catalogo, chave)) { erros.push(`Função «${funcao}»: «${chave}» não existe.`); continue; }
      if (!Array.isArray(acoes) || acoes.some((a) => typeof a !== 'string')) { erros.push(`Função «${funcao}», «${chave}»: ações inválidas.`); continue; }
      const validas = catalogo[chave] ?? [];
      for (const a of acoes as string[]) if (!validas.includes(a)) erros.push(`Função «${funcao}», «${chave}»: a ação «${a}» não existe.`);
    }
  }
  return erros;
}

/** Trava: uma empresa nunca fica sem quem edite funções (senão a configuração ficava presa). */
export function ficaSemGestorDeFuncoes(matriz: MatrizEmpresa): boolean {
  return !Object.values(matriz).some((mapa) => (mapa[CAPACIDADE_GERIR_FUNCOES] ?? []).includes('editar'));
}

export interface AlteracaoPermissao {
  readonly funcao: string;
  readonly chave: string;
  readonly adicionadas: string[];
  readonly removidas: string[];
}

/** Diferença entre duas matrizes, para o histórico/auditoria das alterações (ordem estável). */
export function diferencaMatriz(antes: MatrizEmpresa, depois: MatrizEmpresa): AlteracaoPermissao[] {
  const saida: AlteracaoPermissao[] = [];
  const funcoes = [...new Set([...Object.keys(antes), ...Object.keys(depois)])].sort();
  for (const funcao of funcoes) {
    const a = antes[funcao] ?? {};
    const d = depois[funcao] ?? {};
    const chaves = [...new Set([...Object.keys(a), ...Object.keys(d)])].sort();
    for (const chave of chaves) {
      const ant = new Set(a[chave] ?? []);
      const dep = new Set(d[chave] ?? []);
      const adicionadas = [...dep].filter((x) => !ant.has(x)).sort();
      const removidas = [...ant].filter((x) => !dep.has(x)).sort();
      if (adicionadas.length || removidas.length) saida.push({ funcao, chave, adicionadas, removidas });
    }
  }
  return saida;
}

/** Quem pode editar a matriz: o superusuário ou quem a própria matriz da empresa autoriza. */
export function podeEditarMatriz(usuario: UsuarioRbac | null | undefined, matriz: MatrizEmpresa): boolean {
  return podeComMatriz(usuario, 'editar', CAPACIDADE_GERIR_FUNCOES, matriz);
}

/** Liga ou desliga uma ação numa função (ecrã de gestão); devolve uma cópia ordenada, sem entradas vazias. */
export function alternarPermissao(mapa: MatrizFuncao, chave: string, acao: string, ligada: boolean): Record<string, string[]> {
  const depois: Record<string, string[]> = {};
  for (const [c, acoes] of Object.entries(mapa)) depois[c] = [...acoes];
  const atuais = new Set(depois[chave] ?? []);
  if (ligada) atuais.add(acao); else atuais.delete(acao);
  if (atuais.size > 0) depois[chave] = [...atuais].sort(); else delete depois[chave];
  return Object.fromEntries(Object.keys(depois).sort().map((c) => [c, depois[c] as string[]]));
}
