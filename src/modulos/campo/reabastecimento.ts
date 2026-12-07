// Regras puras do reabastecimento (partilhadas com a interface e os testes).

/** Conquista de espaço confirmada sem as duas fotos: o pedido ao supervisor não pode seguir (sem_prova no Base44). */
// tipo-unknown: o registo vem de fora; só se lêem estes campos
export function conquistaSemProva(r: Readonly<Record<string, unknown>>): boolean {
  if (r.tipo_operacao !== 'CONQUISTA_ESPACO' || r.conquista_confirmada !== true) return false;
  // tipo-unknown: valor de foto vindo de fora; só se testa se está vazio
  const falta = (v: unknown) => v === null || v === undefined || v === '';
  return falta(r.foto_antes) || falta(r.foto_depois);
}
