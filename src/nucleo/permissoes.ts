// Decisão única de permissão. A matriz vem dos módulos (ver registro.ts).
import { ehAdmin } from './papel.ts';
import { permissoesDoPapel } from './registro.ts';

export { ehAdmin };

/** O mínimo do utilizador de que a decisão precisa. */
export interface UsuarioPermissao {
  papel?: string;
  empresa_id?: string | null;
  ativo?: boolean;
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
  return (permissoesDoPapel(usuario.papel)[chave] ?? []).includes(acao);
}
