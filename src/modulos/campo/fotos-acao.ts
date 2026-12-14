// Regras puras das fotos da ação (réplica de FotoAcao do Base44). Não lê nem grava nada.

export const TIPOS_FOTO_ACAO = ['ENTREGA_CUPOM', 'TROCA', 'EXECUCAO', 'CHECKIN'] as const;
export const ESTADOS_FOTO_ACAO = ['ENVIADA', 'PENDENTE', 'FALHOU', 'POR_CLASSIFICAR'] as const;

/** Hora de Luanda (HH:MM, UTC+1) de um instante. */
export function horaDeLuanda(instante: Date): string {
  return new Date(instante.getTime() + 3600_000).toISOString().slice(11, 16);
}

/**
 * Estado ao gravar: sem loja (ponto) ou sem promotora a foto é órfã (POR_CLASSIFICAR); offline fica PENDENTE (fila por enviar);
 * senão ENVIADA. FALHOU só o servidor fixa ao esgotar tentativas, e quem classifica depois pode corrigir o estado.
 */
export function estadoDaFoto(o: { pontoNome?: string | null; promotoraNome?: string | null; origem?: string | null }): 'ENVIADA' | 'PENDENTE' | 'POR_CLASSIFICAR' {
  if (!(o.pontoNome ?? '').trim() || !(o.promotoraNome ?? '').trim()) return 'POR_CLASSIFICAR';
  return o.origem === 'OFFLINE' ? 'PENDENTE' : 'ENVIADA';
}
