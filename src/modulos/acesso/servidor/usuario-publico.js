import { recursoInquilino } from '../../../nucleo/registro.ts';

/** Dados do usuário que podem ir para o navegador (nunca o hash da senha). */
export function usuarioPublico(store, u) {
  if (!u) return null;
  const e = u.empresa_id ? store.obter(recursoInquilino(), u.empresa_id) : null;
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    empresa_id: u.empresa_id ?? null,
    ativo: u.ativo,
    deve_trocar_senha: !!u.deve_trocar_senha,
    colaborador_id: u.colaborador_id ?? null,
    empresa: e ? { id: e.id, nome: e.nome, nome_curto: e.nome_curto ?? null, cor_primaria: e.cor_primaria ?? null } : null,
  };
}
