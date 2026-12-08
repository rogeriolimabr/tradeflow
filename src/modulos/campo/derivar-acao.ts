import type { Servicos } from '../../nucleo/tipos.ts';
import { derivarAcaoPorLojaData } from './vinculo-acao.ts';
import { lerLojasDoDia } from './recursos/roteiros-diarios.ts';

/**
 * Vínculo automático à ação (réplica de vinculoAcao.ts): ação ativa da empresa que inclui a loja na data.
 * A mais recente ganha; sem correspondência ou qualquer falha = null (nunca bloqueia o registo).
 */
export function derivarAcaoId(servicos: Servicos, empresaId: string, lojaId: string, data: string): string | null {
  if (!empresaId || !lojaId || !data) return null;
  try {
    const loja = servicos.store.obter('lojas', lojaId);
    if (!loja) return null;
    const acoes = servicos.store.todos('acoes_campo')
      .filter((a) => !a.arquivado && a.empresa_id === empresaId)
      .sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)))
      .map((a) => ({
        id: String(a.id), nome: String(a.nome), status: String(a.status), empresa_id: String(a.empresa_id),
        data_inicio: a.data_inicio as string | null, data_fim: a.data_fim as string | null,
        lojas_nomes: (lerLojasDoDia(a.lojas_ids) ?? []).map((id) => String(servicos.store.obter('lojas', id)?.nome ?? '')),
      }));
    return derivarAcaoPorLojaData({ acoes, lojaNome: String(loja.nome ?? ''), empresaId, data })?.acao_id || null;
  } catch { return null; }
}
