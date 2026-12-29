/** Regras puras do ecrã do registo de auditoria (réplica de LogAuditoria/OperacaoControlo): o servidor decide o que a pessoa vê; isto só organiza. */
export type RegistoAuditoriaEcra = { id: string; entidade?: string | null; entidade_id?: string | null; tipo?: string | null; resumo?: string | null; utilizador_nome?: string | null; data_hora?: string | null; arquivado?: boolean };
export type OperacaoControloEcra = { id: string; entidade?: string | null; entidade_id?: string | null; estado?: string | null; motivo_manual?: string | null; arquivado?: boolean };

const ROTULO_ENTIDADE: Record<string, string> = { Influencer: 'Influenciador', Campanha: 'Campanha', Publicacao: 'Publicação', Despesa: 'Despesa' };
const PRIORIDADE_ESTADO: Record<string, number> = { MANUAL: 0, PENDENTE: 1, CONFIRMADA: 2 };

/** Nome legível da entidade auditada; desconhecida fica como veio, vazia como «Registo». */
export function rotuloEntidade(entidade: string | null | undefined): string {
  const e = String(entidade ?? '').trim();
  return ROTULO_ENTIDADE[e] ?? (e || 'Registo');
}

/** Registos de auditoria do mais recente para o mais antigo (sem data no fim), sem arquivados; opcionalmente de uma só entidade. */
export function ordenarAuditoria(registos: readonly RegistoAuditoriaEcra[], entidade: string | null = null): RegistoAuditoriaEcra[] {
  return registos
    .filter((r) => !r.arquivado && (!entidade || r.entidade === entidade))
    .sort((a, b) => {
      const ta = Date.parse(String(a.data_hora ?? ''));
      const tb = Date.parse(String(b.data_hora ?? ''));
      return (Number.isNaN(tb) ? -Infinity : tb) - (Number.isNaN(ta) ? -Infinity : ta);
    });
}

/** Operações por rever primeiro: revisão manual, depois pendentes, depois confirmadas; estado desconhecido no fim. */
export function ordenarOperacoes(operacoes: readonly OperacaoControloEcra[]): OperacaoControloEcra[] {
  const peso = (o: OperacaoControloEcra) => PRIORIDADE_ESTADO[String(o.estado ?? '')] ?? 3;
  return operacoes.filter((o) => !o.arquivado).sort((a, b) => peso(a) - peso(b));
}

/** Contagem das operações por estado (só os estados conhecidos). */
export function contarOperacoes(operacoes: readonly OperacaoControloEcra[]): { manuais: number; pendentes: number; confirmadas: number } {
  const ativas = operacoes.filter((o) => !o.arquivado);
  const n = (estado: string) => ativas.filter((o) => o.estado === estado).length;
  return { manuais: n('MANUAL'), pendentes: n('PENDENTE'), confirmadas: n('CONFIRMADA') };
}
