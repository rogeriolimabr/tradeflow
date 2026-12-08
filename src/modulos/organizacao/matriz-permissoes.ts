// Matriz de permissões por função (réplica de oliveMatrizPermissoes.ts do Base44): fonte única da decisão no servidor.
// Nenhuma função tem acesso por omissão; ação desconhecida = 400; função em falta = 403.

export const FUNCOES = ['ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR', 'MOTORISTA', 'ARMAZEM', 'FINANCEIRO', 'MARKETING', 'CLIENTE'] as const;
export type FuncaoEquipa = (typeof FUNCOES)[number];

const F = (...f: FuncaoEquipa[]): readonly FuncaoEquipa[] => f;

export const ACOES = {
  consultar_operacao: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR', 'MOTORISTA', 'ARMAZEM', 'FINANCEIRO', 'MARKETING'),
  criar_cliente: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR'),
  editar_cliente: F('ADMIN', 'GESTOR', 'SUPERVISOR', 'VENDEDOR'),
  criar_rota: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR'),
  atribuir_rota: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR'),
  executar_rota: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR'),
  editar_rota: F('ADMIN', 'GESTOR', 'VENDEDOR', 'SUPERVISOR'),
  criar_pedido: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR'),
  submeter_pedido: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR'),
  aprovar_pedido: F('ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR'),
  rejeitar_pedido: F('ADMIN', 'GESTOR', 'SUPERVISOR'),
  cancelar_pedido: F('ADMIN', 'GESTOR', 'SUPERVISOR', 'VENDEDOR'),
  criar_entrega: F('ADMIN', 'GESTOR', 'COORDENADORA', 'ARMAZEM'),
  faturar_pedido: F('ADMIN', 'GESTOR', 'COORDENADORA', 'FINANCEIRO'),
  estornar: F('ADMIN', 'FINANCEIRO'),
  editar_fatura: F('ADMIN'),
  apagar_registo: F('ADMIN'),
  gerir_acessos: F('ADMIN'),
  consultar_portal: F('CLIENTE', 'ADMIN'),
} as const;
export type AcaoEquipa = keyof typeof ACOES;

export type DecisaoPermissao = { ok: true } | { ok: false; erro: string; estado: 400 | 403 };

/** Decide no servidor; o botão nunca decide. */
export function exigirAcao(funcao: string | undefined | null, acao: string): DecisaoPermissao {
  if (!funcao) return { ok: false, erro: 'Sessão sem função atribuída: acesso não autorizado.', estado: 403 };
  if (!Object.hasOwn(ACOES, acao)) return { ok: false, erro: `Ação desconhecida: ${acao}`, estado: 400 };
  const permitidas: readonly string[] = ACOES[acao as AcaoEquipa];
  if (permitidas.includes(funcao)) return { ok: true };
  return { ok: false, erro: `A função ${funcao} não pode executar «${acao}». As correções e exceções ficam com a administração, auditadas.`, estado: 403 };
}

export const pode = (funcao: string | undefined | null, acao: string): boolean => exigirAcao(funcao, acao).ok;

/** Vista da matriz para o ecrã: por ação, quem pode e quem é recusado. */
export function matriz(): { acao: AcaoEquipa; permite: readonly FuncaoEquipa[]; recusa: FuncaoEquipa[] }[] {
  return (Object.keys(ACOES) as AcaoEquipa[]).map((acao) => ({ acao, permite: ACOES[acao], recusa: FUNCOES.filter((f) => !ACOES[acao].includes(f)) }));
}
