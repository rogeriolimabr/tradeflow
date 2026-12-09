// TNAVd — regras puras da tela de permissões por módulo: cada módulo é uma secção com os seus recursos e capacidades,
// e «marcar tudo do módulo» liga ou desliga todas as ações de uma secção (só as que o utilizador pode conceder).
import type { MatrizFuncao } from './rbac.ts';

export interface ModuloComPermissoes {
  readonly nome: string;
  readonly rotulo: string;
  readonly recursos: readonly { readonly nome: string }[];
  readonly permissoes: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
}

export interface SecaoPermissoes {
  readonly modulo: string;
  readonly rotulo: string;
  /** recursos e capacidades do módulo que existem no catálogo, por ordem de declaração. */
  readonly chaves: readonly string[];
}

export const SECAO_GERAL = 'geral';

/** Agrupa o catálogo por módulo (recursos do módulo + capacidades que ele declara). Cada chave fica só no primeiro módulo
 *  que a declara; o que nenhum módulo declara vai para a secção «Geral». Secções vazias não aparecem. */
export function secoesPorModulo(modulos: readonly ModuloComPermissoes[], catalogo: Readonly<Record<string, readonly string[]>>): SecaoPermissoes[] {
  const usadas = new Set<string>();
  const secoes: SecaoPermissoes[] = [];
  for (const m of modulos) {
    const declaradas = [...m.recursos.map((r) => r.nome), ...Object.values(m.permissoes).flatMap((mapa) => Object.keys(mapa))];
    const chaves = [...new Set(declaradas)].filter((c) => Object.hasOwn(catalogo, c) && !usadas.has(c));
    chaves.forEach((c) => usadas.add(c));
    if (chaves.length) secoes.push({ modulo: m.nome, rotulo: m.rotulo, chaves });
  }
  const resto = Object.keys(catalogo).filter((c) => !usadas.has(c));
  if (resto.length) secoes.push({ modulo: SECAO_GERAL, rotulo: 'Geral', chaves: resto });
  return secoes;
}

export type PodeConceder = (acao: string, chave: string) => boolean;

/** Estado da caixa «marcar tudo» de uma secção, só sobre as ações que se podem conceder. */
export function estadoDaSecao(mapa: MatrizFuncao, chaves: readonly string[], catalogo: Readonly<Record<string, readonly string[]>>, concede: PodeConceder): 'todas' | 'algumas' | 'nenhuma' {
  let total = 0;
  let ligadas = 0;
  for (const c of chaves) {
    for (const a of catalogo[c] ?? []) {
      const ligada = (mapa[c] ?? []).includes(a);
      if (!ligada && !concede(a, c)) continue;
      total += 1;
      if (ligada) ligadas += 1;
    }
  }
  if (ligadas === 0) return 'nenhuma';
  return ligadas === total ? 'todas' : 'algumas';
}

/** Liga (ou desliga) todas as ações de uma secção. Ao ligar só entra o que se pode conceder; ao desligar sai tudo o que
 *  estava ligado (remover nunca excede o que o servidor aceita). Devolve cópia ordenada, sem entradas vazias. */
export function marcarSecao(mapa: MatrizFuncao, chaves: readonly string[], catalogo: Readonly<Record<string, readonly string[]>>, ligada: boolean, concede: PodeConceder): Record<string, string[]> {
  const depois: Record<string, string[]> = {};
  for (const [c, acoes] of Object.entries(mapa)) depois[c] = [...acoes];
  for (const c of chaves) {
    const atuais = new Set(depois[c] ?? []);
    for (const a of catalogo[c] ?? []) {
      if (ligada) { if (concede(a, c)) atuais.add(a); } else atuais.delete(a);
    }
    if (atuais.size > 0) depois[c] = [...atuais].sort(); else delete depois[c];
  }
  return Object.fromEntries(Object.keys(depois).sort().map((c) => [c, depois[c] as string[]]));
}
