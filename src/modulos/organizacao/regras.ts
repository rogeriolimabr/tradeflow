// Regras de organização partilhadas com outros módulos (a matriz de permissões por função).
export { exigirAcao, pode } from './matriz-permissoes.ts';

import { exigirAcao as decidirAcao } from './matriz-permissoes.ts';

// tipo-unknown: registo de cadastro lido da base, de qualquer tipo
interface CadastroLido { arquivado?: unknown; user_id?: unknown; estado_acesso?: unknown; empresa_id?: unknown; funcao?: unknown }

// tipo-unknown: utilizador da sessão, de qualquer tipo
interface UtilizadorLido { id?: unknown; empresa_id?: unknown }

/**
 * Matriz por função nos recursos (T53k): quem tem cadastro de equipa ATIVO fica limitado à sua função
 * (lança erro com o estado 403/400 da matriz); sem cadastro vale só o perfil.
 */
export function exigirFuncaoEquipa(
  store: { todos(recurso: string): readonly CadastroLido[] },
  usuario: UtilizadorLido,
  acao: string,
): void {
  const cad = store.todos('cadastros_equipa').find((c) => !c.arquivado && c.user_id === usuario.id && c.estado_acesso === 'ATIVO' && (c.empresa_id ?? null) === (usuario.empresa_id ?? null));
  if (!cad) return;
  const d = decidirAcao(typeof cad.funcao === 'string' ? cad.funcao : null, acao);
  if (!d.ok) throw Object.assign(new Error(d.erro), { status: d.estado });
}
