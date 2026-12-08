// Registo central: junta todos os módulos ativos numa única fonte da verdade.
// Nada aqui conhece um cadastro específico.
import type { DefCampo, DefModulo, DefRecursoRegistado, MapaPermissoes, Opcao } from './tipos.ts';
import { MODULOS } from '../modulos/index.js';

export interface GrupoMenu {
  readonly modulo: string;
  readonly rotulo: string;
  readonly recursos: readonly string[];
}

interface Construido {
  recursos: Record<string, DefRecursoRegistado>;
  permissoes: Record<string, Record<string, string[]>>;
  papeis: Opcao[];
  menu: GrupoMenu[];
  colecoesInternas: string[];
  inquilino: string;
  catalogo: Record<string, string[]>;
}

function construir(modulos: readonly DefModulo[]): Construido {
  const recursos: Record<string, DefRecursoRegistado> = {};
  const permissoes: Record<string, Record<string, string[]>> = {};
  const papeis: Opcao[] = [];
  const colecoesInternas = new Set<string>();
  const menu: GrupoMenu[] = [];

  for (const mod of modulos) {
    const itens: string[] = [];
    for (const def of mod.recursos) {
      if (recursos[def.nome]) throw new Error(`Recurso "${def.nome}" declarado em dois módulos.`);
      recursos[def.nome] = { ...def, modulo: mod.nome };
      itens.push(def.nome);
    }
    if (itens.length) menu.push({ modulo: mod.nome, rotulo: mod.rotulo, recursos: itens });
    const doModulo: MapaPermissoes = mod.permissoes;
    for (const [papel, mapa] of Object.entries(doModulo)) {
      const destino = (permissoes[papel] ??= {});
      for (const [chave, acoes] of Object.entries(mapa)) {
        destino[chave] = [...new Set([...(destino[chave] ?? []), ...acoes])];
      }
    }
    papeis.push(...mod.papeis);
    for (const c of mod.colecoesInternas) colecoesInternas.add(c);
  }

  for (const def of Object.values(recursos)) {
    for (const c of def.campos) {
      if (c.tipo === 'ref' && (!c.ref || !recursos[c.ref])) throw new Error(`${def.nome}.${c.nome} aponta para cadastro inexistente "${c.ref}".`);
    }
  }
  const inquilinos = Object.values(recursos).filter((d) => d.inquilino);
  const [inquilino] = inquilinos;
  if (inquilinos.length !== 1 || !inquilino) throw new Error('Tem de existir exatamente um recurso com inquilino: true (a empresa).');

  // Catálogo do que se pode conceder (RBAC configurável): cada recurso com as ações CRUD (menos «excluir», que é só do
  // superusuário) e as ações próprias, mais as capacidades que os módulos já declaram nas suas matrizes.
  const catalogo: Record<string, string[]> = {};
  const juntar = (chave: string, acoes: readonly string[]) => { catalogo[chave] = [...new Set([...(catalogo[chave] ?? []), ...acoes.filter((a) => a !== 'excluir')])]; };
  for (const def of Object.values(recursos)) juntar(def.nome, ['ler', 'criar', 'editar', 'arquivar', ...def.acoes.flatMap((a) => (a.permissao ? [a.permissao] : []))]);
  for (const mapa of Object.values(permissoes)) for (const [chave, acoes] of Object.entries(mapa)) juntar(chave, acoes);

  return { recursos, permissoes, papeis, menu, colecoesInternas: [...colecoesInternas], inquilino: inquilino.nome, catalogo };
}

const R = construir(MODULOS);

export const RECURSOS: Readonly<Record<string, DefRecursoRegistado>> = Object.freeze(R.recursos);
export const MENU: readonly GrupoMenu[] = Object.freeze(R.menu);
export const ORDEM_MENU: readonly string[] = Object.freeze(R.menu.flatMap((g) => g.recursos));
export const PAPEIS: readonly Opcao[] = Object.freeze(R.papeis);
export const IMPORTAVEIS: readonly string[] = Object.freeze(Object.values(R.recursos).filter((d) => d.importacao).map((d) => d.nome));
/** Tabelas usadas: uma por recurso + auditoria + histórico de versões + internas dos módulos. */
export const COLECOES: readonly string[] = Object.freeze([...Object.keys(R.recursos), 'auditoria', 'historico_registros', ...R.colecoesInternas]);
/** Coleções só de acréscimo (nunca se alteram nem apagam). */
export const COLECOES_HISTORICO: readonly string[] = Object.freeze(['auditoria', 'historico_registros']);
/** Campos de sistema geridos apenas pelo servidor. */
export const CAMPOS_SISTEMA: readonly string[] = Object.freeze(['id', 'empresa_id', 'versao', 'arquivado', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por']);

export const recursoInquilino = (): string => R.inquilino;
/** Tudo o que uma função pode receber: recurso ou capacidade → ações (nunca «excluir»). */
export const CATALOGO_PERMISSOES: Readonly<Record<string, readonly string[]>> = Object.freeze(R.catalogo);
/** Matriz sugerida ao criar uma empresa: as matrizes dos módulos, sem o superusuário (que não se configura). */
export const matrizSugerida = (): Record<string, Record<string, string[]>> => {
  return Object.fromEntries(Object.entries(R.permissoes).filter(([f]) => f !== 'admin').map(([f, m]) => [f, Object.fromEntries(Object.entries(m).map(([c, a]) => [c, [...a]]))]));
};
export const permissoesDoPapel = (papel: string): Readonly<Record<string, readonly string[]>> => R.permissoes[papel] ?? {};

export function recurso(nome: string): DefRecursoRegistado | null {
  return Object.prototype.hasOwnProperty.call(RECURSOS, nome) ? (RECURSOS[nome] ?? null) : null;
}

export function campo(nomeRecurso: string, nomeCampo: string): DefCampo | null {
  return recurso(nomeRecurso)?.campos.find((c) => c.nome === nomeCampo) ?? null;
}

export function opcao(campoDef: DefCampo | null | undefined, valor: string | null | undefined): Opcao | null {
  return campoDef?.opcoes?.find((o) => o.valor === valor) ?? null;
}

export function rotuloPapel(papel: string): string {
  return PAPEIS.find((p) => p.valor === papel)?.rotulo ?? papel;
}

export function camposDeRef(nomeAlvo: string): { recurso: string; campo: string }[] {
  const out: { recurso: string; campo: string }[] = [];
  for (const [nome, def] of Object.entries(RECURSOS)) {
    for (const c of def.campos) if (c.tipo === 'ref' && c.ref === nomeAlvo) out.push({ recurso: nome, campo: c.nome });
  }
  return out;
}

export interface Secao {
  titulo: string;
  campos: DefCampo[];
}

/** Agrupa os campos pelas secções do formulário/ficha. */
export function secoesDe(campos: readonly DefCampo[], padrao = 'Dados principais'): Secao[] {
  const secoes: Secao[] = [];
  for (const c of campos) {
    const titulo = c.secao ?? padrao;
    let s = secoes.find((x) => x.titulo === titulo);
    if (!s) secoes.push((s = { titulo, campos: [] }));
    s.campos.push(c);
  }
  return secoes;
}
