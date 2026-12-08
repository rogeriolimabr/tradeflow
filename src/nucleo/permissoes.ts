// Decisão única de permissão. A matriz vem dos módulos (ver registro.ts).
import { ehAdmin } from './papel.ts';
import { permissoesDoPapel } from './registro.ts';
import { podeComMatriz, type MatrizEmpresa } from './rbac.ts';

export { ehAdmin };

/** O mínimo do utilizador de que a decisão precisa. */
export interface UsuarioPermissao {
  papel?: string;
  empresa_id?: string | null;
  ativo?: boolean;
}

// Matriz configurada da empresa do utilizador (TRBACc), ligada no início do pedido. Não faz parte do registo.
const matrizes = new WeakMap<object, MatrizEmpresa>();

/** Liga ao utilizador a matriz das funções da sua empresa; a partir daqui `pode()` decide por ela. */
export function ligarMatriz(usuario: object, matriz: MatrizEmpresa): void {
  matrizes.set(usuario, matriz);
}

/**
 * @param acao   'ler' | 'criar' | 'editar' | 'arquivar' | 'excluir' ou uma capacidade (ex.: 'ver_equipa')
 * @param chave  nome do recurso ou capacidade do núcleo ('auditoria', 'importar', 'campo'…)
 */
export function pode(usuario: UsuarioPermissao | null | undefined, acao: string, chave: string): boolean {
  if (!usuario || usuario.ativo === false) return false;
  if (ehAdmin(usuario)) return true;
  if (acao === 'excluir') return false;
  if (!usuario.empresa_id || !usuario.papel) return false;
  const matriz = matrizes.get(usuario);
  // Empresa com funções configuradas: manda a matriz dela. Sem funções (ainda): vale a sugestão dos módulos.
  if (matriz) return podeComMatriz(usuario, acao, chave, matriz);
  return (permissoesDoPapel(usuario.papel)[chave] ?? []).includes(acao);
}
