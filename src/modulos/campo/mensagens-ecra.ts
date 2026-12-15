/** Regras puras do ecrã de Mensagens do campo (o servidor só devolve as mensagens de quem envia ou recebe; isto só ordena e resume). */

export type MensagemEcra = { id: string; acao_nome?: string | null; de_nome?: string | null; para_nome?: string | null; para_user_id?: string | null; texto?: string | null; lida_em?: string | null; criado_em?: string | null };

/** Por ler primeiro, depois a mais recente. */
export function ordenarMensagens<T extends MensagemEcra>(mensagens: readonly T[]): T[] {
  return [...mensagens].sort((a, b) => Number(!!a.lida_em) - Number(!!b.lida_em) || (b.criado_em ?? '').localeCompare(a.criado_em ?? ''));
}

/** Recebidas por ler = as do utilizador ainda sem `lida_em`; sem `utilizadorId` não se inventa nada. */
export function resumoDeMensagens(mensagens: readonly MensagemEcra[], utilizadorId?: string | null): { total: number; porLer: number } {
  return {
    total: mensagens.length,
    porLer: utilizadorId ? mensagens.filter((m) => m.para_user_id === utilizadorId && !m.lida_em).length : 0,
  };
}

/** Texto curto para a lista (sem partir a meio de uma palavra a mais de 140 caracteres). */
export function previaDaMensagem(texto: string | null | undefined, max = 140): string {
  const t = (texto ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max).replace(/\s+\S*$/, '')}…`;
}
