// TNAVa — regras puras da navegação por módulos (sem ecrã): que módulos o utilizador vê, a que módulo pertence um
// endereço, que itens do menu ficam dentro de um módulo e qual é o módulo ativo. Decide sempre por `pode()`, nunca pelo nome do papel.
import type { DefModulo } from './tipos.ts';

export type PodeModulos<U> = (usuario: U, acao: string, chave: string) => boolean;

export interface CartaoModulo {
  nome: string;
  rotulo: string;
  icone: string;
  descricao: string;
  cor: string;
}

interface ItemMenu { href: string }
interface GrupoMenu<I extends ItemMenu> { rotulo: string | null; itens: I[] }

type ModuloMinimo = Pick<DefModulo, 'nome' | 'rotulo' | 'icone' | 'descricao' | 'cor'> & { readonly recursos: readonly { readonly nome: string }[] };

const PREFIXO_RECURSO = '/r/';

/** Módulos em que o utilizador pode ler pelo menos um recurso (ordem dos módulos), já como dados de cartão. */
export function modulosVisiveis<U>(usuario: U | null | undefined, modulos: readonly ModuloMinimo[], pode: PodeModulos<U>): CartaoModulo[] {
  if (!usuario) return [];
  return modulos
    .filter((m) => m.recursos.some((r) => pode(usuario, 'ler', r.nome)))
    .map(({ nome, rotulo, icone, descricao, cor }) => ({ nome, rotulo, icone, descricao, cor }));
}

/** Nome do módulo dono de um endereço `/r/<recurso>[/…]`; `null` para endereços fora dos módulos (início, conta…). */
export function moduloDoCaminho(caminho: string, modulos: readonly ModuloMinimo[]): string | null {
  if (!caminho.startsWith(PREFIXO_RECURSO)) return null;
  const recurso = caminho.slice(PREFIXO_RECURSO.length).split(/[/?#]/, 1)[0];
  return modulos.find((m) => m.recursos.some((r) => r.nome === recurso))?.nome ?? null;
}

/** Grupos do menu só com as telas do módulo; grupos que ficam vazios desaparecem. */
export function gruposDoModulo<I extends ItemMenu>(grupos: readonly GrupoMenu<I>[], nomeModulo: string, modulos: readonly ModuloMinimo[]): GrupoMenu<I>[] {
  return grupos
    .map((g) => ({ ...g, itens: g.itens.filter((i) => moduloDoCaminho(i.href, modulos) === nomeModulo) }))
    .filter((g) => g.itens.length > 0);
}

/**
 * Módulo ativo: o do endereço atual (link direto manda); senão o último usado, se ainda for visível;
 * senão o único visível; senão nenhum (mostra-se a grelha de cartões).
 */
export function moduloAtivo(visiveis: readonly CartaoModulo[], { caminho = '', ultimo = null }: { caminho?: string; ultimo?: string | null } = {}, modulos: readonly ModuloMinimo[] = []): string | null {
  const nomes = new Set(visiveis.map((v) => v.nome));
  const doCaminho = moduloDoCaminho(caminho, modulos);
  if (doCaminho && nomes.has(doCaminho)) return doCaminho;
  if (visiveis.length === 1) return visiveis[0]!.nome;
  if (ultimo && nomes.has(ultimo)) return ultimo;
  return null;
}

/**
 * Entrada direta: com um único módulo visível não há o que escolher, vai-se à primeira tela dele (a primeira do menu
 * desse módulo). Com zero ou vários módulos, ou sem telas, não há destino (mostra-se a grelha de cartões).
 */
export function destinoDoModuloUnico<I extends ItemMenu>(visiveis: readonly CartaoModulo[], grupos: readonly GrupoMenu<I>[], modulos: readonly ModuloMinimo[]): string | null {
  if (visiveis.length !== 1) return null;
  return gruposDoModulo(grupos, visiveis[0]!.nome, modulos)[0]?.itens[0]?.href ?? null;
}

/**
 * Menu de quem está dentro de um módulo: as telas do módulo e, num grupo «Geral», as telas que não pertencem a nenhum
 * módulo (conta, histórico, relatórios…), para nada ficar inacessível. O início (`/`) sai: volta-se pelo botão «Módulos».
 */
export function menuDoModulo<I extends ItemMenu>(grupos: readonly GrupoMenu<I>[], nomeModulo: string, modulos: readonly ModuloMinimo[]): GrupoMenu<I>[] {
  const vistos = new Set<string>();
  const gerais = grupos
    .flatMap((g) => g.itens)
    .filter((i) => i.href !== '/' && moduloDoCaminho(i.href, modulos) === null && !vistos.has(i.href) && vistos.add(i.href));
  return [...gruposDoModulo(grupos, nomeModulo, modulos), ...(gerais.length ? [{ rotulo: 'Geral', itens: gerais }] : [])];
}
