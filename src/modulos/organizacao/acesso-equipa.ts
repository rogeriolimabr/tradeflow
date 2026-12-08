// Ciclo de convite e acesso do cadastro da equipa (réplica de fichaCadastralOlive/validacaoAcessoOlive do Base44): regras puras.
// A gravação, o envio do convite e a associação ao utilizador ficam para o servidor e para o ecrã.

/** Validade interna do convite (DIAS_VALIDADE do Base44). */
export const DIAS_VALIDADE_CONVITE = 7;

export type EstadoConvite = 'POR_CONVIDAR' | 'PENDENTE' | 'ACEITE' | 'EXPIRADO' | 'CANCELADO';
export type EstadoAcesso = 'A_CONFIGURAR' | 'ATIVO' | 'INATIVO';
export type AcaoAcesso = 'convidar' | 'aceitar' | 'expirar' | 'cancelar_convite' | 'desativar' | 'reativar';

export type CadastroParaAcesso = {
  arquivado?: boolean; email?: string; user_id?: string | null;
  estado_convite: EstadoConvite; estado_acesso: EstadoAcesso; funcao: string;
};
export type ContextoAcesso = {
  /** O utilizador que executa a ação (nunca pode desativar o próprio acesso). */
  ator_user_id?: string;
  /** Quantos administradores ativos existem na empresa (não se desativa o último). */
  administradores_ativos: number;
};
export type ResultadoAcesso =
  | { ok: true; estado_convite: EstadoConvite; estado_acesso: EstadoAcesso }
  | { ok: false; erro: string; estado: 400 | 403 | 409 };

const recusa = (erro: string, estado: 400 | 403 | 409 = 409): ResultadoAcesso => ({ ok: false, erro, estado });

/**
 * Aplica uma ação ao cadastro e devolve os novos estados, ou a recusa.
 * Convidar: só cadastro não arquivado, com e-mail, ainda por convidar (ou convite expirado/cancelado: reenvio).
 * Aceitar e expirar: só convite pendente. Cancelar: só convite pendente. Aceitar ativa o acesso.
 * Desativar: só acesso ativo, nunca o próprio e nunca o último administrador. Reativar: só acesso inativo.
 */
export function aplicarAcaoAcesso(c: CadastroParaAcesso, acao: AcaoAcesso, ctx: ContextoAcesso): ResultadoAcesso {
  if (c.arquivado) return recusa('Cadastro arquivado: prepare um cadastro novo para esta pessoa.');
  const mantem = { estado_convite: c.estado_convite, estado_acesso: c.estado_acesso };
  switch (acao) {
    case 'convidar':
      if (c.estado_acesso === 'INATIVO') return recusa('Cadastro com acesso inativo: reative o acesso antes de enviar um convite.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c.email ?? '').trim())) return recusa('Sem e-mail válido não há convite.', 400); // nosemgrep: regex_dos — regex linear (classes disjuntas), e-mail limitado pelo esquema
      if (c.estado_convite === 'PENDENTE') return recusa('Já existe um convite pendente.');
      if (c.estado_convite === 'ACEITE') return recusa('O convite já foi aceite.');
      return { ok: true, ...mantem, estado_convite: 'PENDENTE' };
    case 'aceitar':
      if (c.estado_acesso === 'INATIVO') return recusa('Cadastro com acesso inativo: a aceitação do convite não o ativa; reative o acesso primeiro.');
      if (c.estado_convite !== 'PENDENTE') return recusa('Só um convite pendente pode ser aceite.');
      return { ok: true, estado_convite: 'ACEITE', estado_acesso: 'ATIVO' };
    case 'expirar':
      if (c.estado_convite !== 'PENDENTE') return recusa('Só um convite pendente expira.');
      return { ok: true, ...mantem, estado_convite: 'EXPIRADO' };
    case 'cancelar_convite':
      if (c.estado_convite !== 'PENDENTE') return recusa('Só um convite pendente se cancela.');
      return { ok: true, ...mantem, estado_convite: 'CANCELADO' };
    case 'desativar':
      if (c.estado_acesso !== 'ATIVO') return recusa('Só um acesso ativo se desativa.');
      if (ctx.ator_user_id && c.user_id && ctx.ator_user_id === c.user_id) return recusa('Não pode desativar o seu próprio acesso.', 403);
      if (c.funcao === 'ADMIN' && ctx.administradores_ativos <= 1) return recusa('Não se desativa o último administrador.', 403);
      return { ok: true, ...mantem, estado_acesso: 'INATIVO' };
    case 'reativar':
      if (c.estado_acesso !== 'INATIVO') return recusa('Só um acesso inativo se reativa.');
      return { ok: true, ...mantem, estado_acesso: 'ATIVO' };
  }
}

/** Papel de acesso (campo `papel` de `usuarios`) que cada função do cadastro da equipa pede. Dúvida registada na PASSAGEM (T53o). */
export const PAPEL_POR_FUNCAO: Readonly<Record<string, string>> = {
  ADMIN: 'admin', GESTOR: 'gestor', COORDENADORA: 'gestor', SUPERVISOR: 'supervisor',
  VENDEDOR: 'promotor', MOTORISTA: 'promotor', ARMAZEM: 'promotor', FINANCEIRO: 'promotor', MARKETING: 'promotor', CLIENTE: 'cliente',
};
/** Nível de cada papel: o perfil aplicado ao aceitar nunca desce o nível já existente. */
const NIVEL_PAPEL: Readonly<Record<string, number>> = { cliente: 0, promotor: 1, supervisor: 2, gestor: 3, admin: 4 };

export type ContextoPerfil = {
  ator_user_id?: string; ator_admin: boolean;
  /** Administradores ativos da empresa (utilizadores com papel admin e ativos). */
  administradores_ativos: number;
};
export type ResultadoPerfil =
  | { ok: true; papel: string; mudou: boolean }
  | { ok: false; erro: string; estado: 403 | 409 };

/**
 * Perfil de acesso a aplicar ao utilizador quando o cadastro é aceite (réplica de associarCadastro do Base44).
 * Nunca rebaixa; nunca altera o próprio ator nem o último administrador ativo; só um administrador cria outro.
 */
export function perfilAoAceitar(funcao: string, utilizador: { id: string; papel?: string }, ctx: ContextoPerfil): ResultadoPerfil {
  const alvo = PAPEL_POR_FUNCAO[funcao];
  if (!alvo) return { ok: false, erro: `Função ${funcao} sem perfil de acesso definido.`, estado: 409 };
  const atual = utilizador.papel ?? '';
  const nivelAtual = NIVEL_PAPEL[atual];
  // Papel atual desconhecido, igual ou superior: mantém-se (nunca rebaixar nem tocar no que não se conhece).
  if (atual === alvo || (nivelAtual !== undefined && nivelAtual >= NIVEL_PAPEL[alvo]!)) return { ok: true, papel: atual, mudou: false };
  if (nivelAtual === undefined && atual) return { ok: true, papel: atual, mudou: false };
  if (ctx.ator_user_id && ctx.ator_user_id === utilizador.id) return { ok: true, papel: atual, mudou: false };
  if (alvo === 'admin' && !ctx.ator_admin) return { ok: false, erro: 'Só um administrador pode aceitar um cadastro com função ADMIN.', estado: 403 };
  return { ok: true, papel: alvo, mudou: true };
}
