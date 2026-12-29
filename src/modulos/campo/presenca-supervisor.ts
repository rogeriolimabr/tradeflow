// Regras puras da presença diária do supervisor/coordenador (réplica de presencaSupervisorCampo do Base44: checkin e checkout).

/** Hora «HH:MM» de Luanda (UTC+1) de um instante. */
export function horaDeLuanda(instante: Date = new Date()): string {
  return new Date(instante.getTime() + 3600000).toISOString().slice(11, 16);
}

/** Pendências do check-out: até 20 textos de 300 letras, sem vazios (o Base44 cortava cada uma a 300). */
export function limparPendencias(bruto: unknown): string[] { // tipo-unknown: texto JSON vindo do cliente, validado aqui
  let lista: unknown = bruto;
  if (typeof bruto === 'string') { try { lista = JSON.parse(bruto); } catch { return []; } }
  if (!Array.isArray(lista)) return [];
  return lista.map((p) => String(p ?? '').trim().slice(0, 300)).filter((p) => p !== '').slice(0, 20);
}

/** Erro do check-out: só hoje, só depois do check-in e uma só vez. null = pode fechar. */
export function erroCheckOutSupervisor(o: { data: string; hoje: string; checkinEm: string | null | undefined; checkoutEm: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.checkinEm || o.data !== o.hoje) return { status: 400, erro: 'Sem check-in registado hoje. Faz o check-in primeiro.' };
  if (o.checkoutEm) return { status: 400, erro: 'Check-out já registado hoje.' };
  return null;
}
