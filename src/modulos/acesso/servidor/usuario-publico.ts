import { recursoInquilino } from '../../../nucleo/registro.ts';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import type { Registro } from '../../../nucleo/tipos.ts';
import type { MatrizFuncao } from '../../../nucleo/rbac.ts';
import { funcoesDaEmpresa, lerPermissoes } from '../regras.ts';

export interface UsuarioPublico {
  id: string;
  nome: string | null;
  email: string | null;
  papel: string | null;
  empresa_id: string | null;
  ativo: boolean | null;
  deve_trocar_senha: boolean;
  colaborador_id: string | null;
  /** O que a função do usuário pode fazer na empresa dele (para o ecrã esconder o que não pode). null = a empresa ainda não tem funções (vale a sugestão dos módulos). */
  permissoes: MatrizFuncao | null;
  empresa: { id: string; nome: string | null; nome_curto: string | null; cor_primaria: string | null } | null;
}

// tipo-unknown: valor de um campo livre do registo; só sai daqui como texto ou null.
const texto = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/** Dados do usuário que podem ir para o navegador (nunca o hash da senha). */
export function usuarioPublico(store: StoreSqlite, u: Registro | null | undefined): UsuarioPublico | null {
  if (!u) return null;
  const funcao = u.empresa_id ? funcoesDaEmpresa(store, u.empresa_id) : [];
  const propria = funcao.find((f) => f.chave === u['papel'] && f.ativo !== false);
  const e = u.empresa_id ? store.obter(recursoInquilino(), u.empresa_id) : null;
  return {
    id: u.id,
    nome: texto(u['nome']),
    email: texto(u['email']),
    papel: texto(u['papel']),
    empresa_id: u.empresa_id ?? null,
    ativo: typeof u['ativo'] === 'boolean' ? u['ativo'] : null,
    deve_trocar_senha: !!u['deve_trocar_senha'],
    colaborador_id: texto(u['colaborador_id']),
    permissoes: funcao.length === 0 ? null : propria ? lerPermissoes(propria.permissoes) : {},
    empresa: e ? { id: e.id, nome: texto(e['nome']), nome_curto: texto(e['nome_curto']), cor_primaria: texto(e['cor_primaria']) } : null,
  };
}
