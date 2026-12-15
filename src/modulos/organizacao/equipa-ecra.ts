/** Regras puras do ecrã Equipa (réplica de Equipa.jsx): resume convites e acessos do que o servidor devolveu; nada é decidido aqui. */
export type CadastroEcra = {
  id: string; arquivado?: boolean; nome?: string; funcao?: string;
  estado_convite?: string; estado_acesso?: string; convite_expira_em?: string | null;
};

export interface ResumoEquipa {
  total: number;
  acessoAtivo: number;
  acessoInativo: number;
  porConfigurar: number;
  porConvidar: number;
  convitesPendentes: number;
  convitesExpirados: number;
}

/** Cadastros arquivados ficam fora de tudo. «Por convidar» = ainda sem convite (ou convite cancelado/expirado) e sem acesso ativo. */
export function resumoEquipa(cadastros: readonly CadastroEcra[]): ResumoEquipa {
  const vivos = cadastros.filter((c) => !c.arquivado);
  const n = (f: (c: CadastroEcra) => boolean) => vivos.filter(f).length;
  return {
    total: vivos.length,
    acessoAtivo: n((c) => c.estado_acesso === 'ATIVO'),
    acessoInativo: n((c) => c.estado_acesso === 'INATIVO'),
    porConfigurar: n((c) => c.estado_acesso === 'A_CONFIGURAR'),
    porConvidar: n((c) => c.estado_acesso !== 'ATIVO' && c.estado_acesso !== 'INATIVO' && (c.estado_convite === 'POR_CONVIDAR' || c.estado_convite === 'CANCELADO' || c.estado_convite === 'EXPIRADO')),
    convitesPendentes: n((c) => c.estado_convite === 'PENDENTE'),
    convitesExpirados: n((c) => c.estado_convite === 'EXPIRADO'),
  };
}

/** Pessoas por função (só ativas no cadastro), da maior para a menor; empate por nome da função. */
export function pessoasPorFuncao(cadastros: readonly CadastroEcra[]): { funcao: string; n: number }[] {
  const m = new Map<string, number>();
  for (const c of cadastros) {
    if (c.arquivado) continue;
    const f = String(c.funcao ?? '').trim() || 'SEM_FUNCAO';
    m.set(f, (m.get(f) ?? 0) + 1);
  }
  return [...m].map(([funcao, n]) => ({ funcao, n })).sort((a, b) => b.n - a.n || a.funcao.localeCompare(b.funcao));
}

/** Convites pendentes cujo prazo já passou (o servidor ainda os marca como expirados só por ação): aviso no ecrã, nada se altera aqui. */
export function convitesAtrasados(cadastros: readonly CadastroEcra[], agora: Date): CadastroEcra[] {
  return cadastros.filter((c) => {
    if (c.arquivado || c.estado_convite !== 'PENDENTE' || !c.convite_expira_em) return false;
    const t = Date.parse(c.convite_expira_em);
    return Number.isFinite(t) && t < agora.getTime();
  });
}
