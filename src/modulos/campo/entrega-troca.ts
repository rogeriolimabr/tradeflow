import type { DefAcao } from '../../nucleo/tipos.ts';

type Contexto = Parameters<DefAcao['executar']>[0];

/**
 * Quando os números de uma troca mudam (correção direta ou pedido aprovado) e a entrega ao consumidor da troca já foi lançada,
 * o razão é imutável: anula-se a entrega ativa e lança-se outra com os números novos (o Base44 reescrevia o movimento).
 * `antes` procura a entrega ativa ANTES de gravar a troca; `depois` lança a nova ENTREGA_CONSUMIDOR e tem de correr a seguir à gravação.
 * Se não houver entrega ativa (ou os números não mudaram) não faz nada.
 */
export function reemitirEntregaDaTroca(o: {
  usuario: Contexto['usuario']; servicos: Contexto['servicos'];
  troca: Record<string, unknown>; // tipo-unknown: registo genérico do armazém
  numerosAtuais: string | null; numerosNovos: string | null; motivo: string }) {
  const { usuario, servicos, troca } = o;
  const mudou = o.numerosNovos !== o.numerosAtuais;
  const movimentos = servicos.store.todos('movimentos_cupao');
  const entregaAntiga = mudou ? movimentos.filter((m) => !m.arquivado && m.empresa_id === usuario.empresa_id && m.tipo === 'ENTREGA_CONSUMIDOR' && m.troca_id === troca.id
    && !movimentos.some((a) => !a.arquivado && a.tipo === 'ANULACAO' && a.anula_movimento_id === m.id))[0] : undefined;
  if (entregaAntiga) servicos.registros.criar(usuario, 'movimentos_cupao', { acao_id: String(troca.acao_id), tipo: 'ANULACAO', anula_movimento_id: String(entregaAntiga.id), motivo: `Correção da troca: ${o.motivo}`.slice(0, 500) });
  return {
    depois: () => {
      if (entregaAntiga && o.numerosNovos) servicos.registros.criar(usuario, 'movimentos_cupao', { acao_id: String(troca.acao_id), tipo: 'ENTREGA_CONSUMIDOR', troca_id: String(troca.id),
        promotora_id: String(entregaAntiga.promotora_id ?? ''), cupao_numero: o.numerosNovos.split(',').join(' ') });
    },
  };
}
