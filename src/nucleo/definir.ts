// Funções usadas pelos módulos para se declararem ao núcleo.
// Validam a forma da declaração cedo, para um erro aparecer no arranque e não em produção.
import type { DefModulo, DefRecurso, EntradaModulo, EntradaRecurso } from './tipos.ts';
import { tipoCampo } from './tipos-campo.ts';

const CHAVES_RECURSO = new Set([
  'nome', 'rotulo', 'singular', 'icone', 'descricao', 'porEmpresa', 'inquilino', 'campoTitulo', 'ordemPadrao', 'campos',
  'unicos', 'unicosGlobais', 'camposSecretos', 'validar', 'pendencias', 'duplicados', 'distribuicoes', 'importacao', 'acoes', 'regras', 'opcaoAtiva',
  'escopo',
]);
const GANCHOS = new Set(['antesDeGravar', 'aoCriar', 'antesDeArquivar', 'depois', 'semEmpresa']);
const OBRIGATORIAS = ['nome', 'rotulo', 'singular', 'campoTitulo', 'campos'] as const;

/**
 * Declara um cadastro (recurso). Ver docs/ARQUITETURA.md para todas as opções.
 */
export function definirRecurso(def: EntradaRecurso): DefRecurso {
  for (const k of Object.keys(def)) if (!CHAVES_RECURSO.has(k)) throw new Error(`Recurso ${def.nome}: opção desconhecida "${k}"`);
  for (const k of OBRIGATORIAS) if (!def[k]) throw new Error(`Recurso sem "${k}"`);
  for (const k of Object.keys(def.regras ?? {})) if (!GANCHOS.has(k)) throw new Error(`Recurso ${def.nome}: gancho desconhecido "${k}"`);
  const nomes = new Set<string>();
  for (const c of def.campos) {
    if (nomes.has(c.nome)) throw new Error(`Recurso ${def.nome}: campo repetido ${c.nome}`);
    nomes.add(c.nome);
    if (!tipoCampo(c.tipo)) throw new Error(`Recurso ${def.nome}.${c.nome}: tipo desconhecido ${c.tipo}`);
    if (c.tipo === 'enum' && !c.opcoes?.length) throw new Error(`Recurso ${def.nome}.${c.nome}: enum sem opções`);
  }
  if (!nomes.has(def.campoTitulo)) throw new Error(`Recurso ${def.nome}: campoTitulo inválido`);
  if (def.escopo !== undefined && typeof def.escopo !== 'function') throw new Error(`Recurso ${def.nome}: escopo tem de ser uma função`);
  return Object.freeze({
    porEmpresa: true,
    inquilino: false,
    ordemPadrao: def.campoTitulo,
    unicos: [],
    pendencias: [],
    duplicados: [],
    distribuicoes: [],
    acoes: [],
    regras: {},
    importacao: null,
    camposSecretos: [],
    ...def,
  });
}

/**
 * Declara um módulo de negócio: um conjunto de recursos, permissões por papel e (opcional)
 * papéis e coleções internas.
 */
export function definirModulo(mod: EntradaModulo): DefModulo {
  for (const k of ['nome', 'rotulo', 'recursos'] as const) if (!mod[k]) throw new Error(`Módulo sem "${k}"`);
  return Object.freeze({ permissoes: {}, papeis: [], colecoesInternas: [], icone: 'caixa', descricao: '', cor: 'neutra', ...mod });
}
