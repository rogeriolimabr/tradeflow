/** Regras puras do ecrã de Avisos do campo (o servidor guarda os avisos; isto só decide quais se mostram e em que ordem). */
export type AvisoEcra = {
  id: string; titulo: string; mensagem: string; tipo: string; publico_alvo: string;
  ativo?: boolean | null; fixado?: boolean | null; destaque?: boolean | null;
  exibe_de?: string | null; exibe_ate?: string | null; criado_por_nome?: string | null; criado_em?: string | null;
};

/** Público do aviso conforme a função de quem lê (gestão vê todos). */
export function publicoDaFuncao(funcao: string | null | undefined): string | null {
  const f = String(funcao ?? '').toUpperCase();
  if (f.startsWith('PROMOTOR')) return 'PROMOTORAS';
  if (f.startsWith('SUPERVISOR')) return 'SUPERVISORES';
  if (f.startsWith('COORDENADOR')) return 'COORDENADORES';
  return null;
}

/** Aviso visível: ativo, dentro do período (datas AAAA-MM-DD, inclusivas) e do público de quem lê (null = vê tudo). */
export function avisoVisivel(a: AvisoEcra, hoje: string, publico: string | null): boolean {
  if (a.ativo === false) return false;
  if (a.exibe_de && hoje < a.exibe_de) return false;
  if (a.exibe_ate && hoje > a.exibe_ate) return false;
  return publico === null || a.publico_alvo === 'TODOS' || a.publico_alvo === publico;
}

/** Avisos a mostrar: fixados primeiro, depois destaque, depois os mais recentes. */
export function avisosParaMostrar(avisos: readonly AvisoEcra[], hoje: string, publico: string | null): AvisoEcra[] {
  const peso = (a: AvisoEcra) => (a.fixado ? 2 : 0) + (a.destaque ? 1 : 0);
  return avisos.filter((a) => avisoVisivel(a, hoje, publico))
    .sort((a, b) => peso(b) - peso(a) || String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? '')));
}

export const COR_AVISO: Record<string, 'azul' | 'amarelo' | 'vermelho' | 'verde'> = {
  info: 'azul', alerta: 'amarelo', urgente: 'vermelho', sucesso: 'verde', promocao: 'azul', destaque: 'verde',
};
export const corDoAviso = (tipo: string) => COR_AVISO[tipo] ?? 'azul';
