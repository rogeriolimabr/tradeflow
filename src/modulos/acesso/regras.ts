// API pública do módulo Acesso para outros módulos: funções e permissões por empresa (TRBACb).
import { CAPACIDADE_GERIR_FUNCOES, type MatrizEmpresa, type MatrizFuncao } from '../../nucleo/rbac.ts';
import { matrizSugerida } from '../../nucleo/registro.ts';
import { ligarMatriz } from '../../nucleo/permissoes.ts';
import type { Dados, Registro, Servicos, Usuario } from '../../nucleo/tipos.ts';

export { CAPACIDADE_GERIR_FUNCOES };

/** Lê o JSON das permissões de um registo (inválido = vazio; a gravação já o validou). */
// tipo-unknown: valor guardado no registo, de qualquer tipo
export function lerPermissoes(bruto: unknown): MatrizFuncao {
  if (typeof bruto !== 'string') return {};
  try {
    // tipo-unknown: JSON guardado, validado por validarMatriz antes de gravar
    const o: unknown = JSON.parse(bruto);
    if (typeof o !== 'object' || o === null || Array.isArray(o)) return {};
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map(String) : []]));
  } catch { return {}; }
}

/** Matriz da empresa a partir dos registos ativos (função → permissões). */
export function matrizDosRegistos(registos: readonly Registro[]): MatrizEmpresa {
  return Object.fromEntries(registos.filter((r) => !r.arquivado && r.ativo !== false).map((r) => [String(r.chave), lerPermissoes(r.permissoes)]));
}

/** Forma canónica: ações sem repetidos e ordenadas, chaves ordenadas, sem entradas vazias. */
export function normalizar(m: MatrizFuncao): MatrizFuncao {
  return Object.fromEntries(Object.keys(m).sort().map((c) => [c, [...new Set(m[c])].sort()] as const).filter(([, a]) => a.length > 0));
}

/** Dados de uma função da sugestão inicial. */
export function dadosDaSugestao(chave: string, mapa: MatrizFuncao): Dados {
  return { chave, nome: chave.charAt(0).toUpperCase() + chave.slice(1).replace(/_/g, ' '), permissoes: JSON.stringify(normalizar(mapa)), ativo: true };
}

/** Empresa nova: as funções começam como cópia da sugestão dos módulos (depois editam-se por empresa). */
export function criarFuncoesIniciais(servicos: Servicos, usuario: Usuario, empresaId: string): void {
  const sugestao = matrizSugerida();
  // A função que gere as funções vai primeiro: a trava «nunca ficar sem gestor de funções» exige-a.
  const chaves = Object.keys(sugestao).sort((a, b) => Number((sugestao[b]?.[CAPACIDADE_GERIR_FUNCOES] ?? []).length > 0) - Number((sugestao[a]?.[CAPACIDADE_GERIR_FUNCOES] ?? []).length > 0) || a.localeCompare(b));
  for (const chave of chaves) servicos.registros.criar(usuario, 'funcoes_acesso', { ...dadosDaSugestao(chave, sugestao[chave] ?? {}), empresa_id: empresaId }, { porServico: true });
}

interface LeitorDeRegistos { todos(nome: string): Registro[] }

/** Funções da empresa (não arquivadas). Vazio = a empresa ainda não configurou funções. */
export function funcoesDaEmpresa(store: LeitorDeRegistos, empresaId: string | null | undefined): Registro[] {
  if (!empresaId) return [];
  return store.todos('funcoes_acesso').filter((r) => r.empresa_id === empresaId && !r.arquivado);
}

/** Liga ao utilizador a matriz da sua empresa, se ela já tem funções (TRBACc). O administrador não pertence a empresas. */
export function ligarMatrizDaEmpresa(store: LeitorDeRegistos, usuario: Usuario): void {
  const funcoes = funcoesDaEmpresa(store, usuario.empresa_id);
  if (funcoes.length > 0) ligarMatriz(usuario, matrizDosRegistos(funcoes));
}
