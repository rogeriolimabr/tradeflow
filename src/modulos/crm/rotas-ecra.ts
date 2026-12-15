/** Regras puras do ecrã das rotas (réplica de Rotas.jsx): o servidor limita as rotas ao que a pessoa vê; isto só organiza o que veio. */
export type RotaEcra = {
  id: string;
  codigo?: string;
  nome?: string;
  data?: string | null;
  modalidade?: string;
  status_execucao?: string;
  vendedor_nome?: string | null;
  arquivado?: boolean;
};

export type GrupoRotas = { chave: 'em_curso' | 'hoje' | 'proximas' | 'anteriores'; rotulo: string; rotas: RotaEcra[] };

const ordemData = (a: RotaEcra, b: RotaEcra) => String(a.data ?? '').localeCompare(String(b.data ?? '')) || String(a.codigo ?? '').localeCompare(String(b.codigo ?? ''));

/**
 * Separa as rotas em: em curso (iniciadas, qualquer data), hoje (planeadas), próximas (planeadas depois de hoje, a mais próxima
 * primeiro) e anteriores (concluídas ou planeadas já passadas, a mais recente primeiro). Rotas arquivadas não aparecem; grupos vazios saem.
 */
export function agruparRotas(rotas: readonly RotaEcra[], hoje: string): GrupoRotas[] {
  const vivas = rotas.filter((r) => !r.arquivado);
  const emCurso = vivas.filter((r) => r.status_execucao === 'INICIADA').sort(ordemData);
  const planeadas = vivas.filter((r) => r.status_execucao !== 'INICIADA' && r.status_execucao !== 'CONCLUIDA');
  const hojeLista = planeadas.filter((r) => String(r.data ?? '') === hoje).sort(ordemData);
  const proximas = planeadas.filter((r) => String(r.data ?? '') > hoje).sort(ordemData);
  const anteriores = [...vivas.filter((r) => r.status_execucao === 'CONCLUIDA'), ...planeadas.filter((r) => String(r.data ?? '') < hoje)].sort((a, b) => ordemData(b, a));
  const grupos: GrupoRotas[] = [
    { chave: 'em_curso', rotulo: 'Em curso', rotas: emCurso },
    { chave: 'hoje', rotulo: 'Hoje', rotas: hojeLista },
    { chave: 'proximas', rotulo: 'Próximas', rotas: proximas },
    { chave: 'anteriores', rotulo: 'Anteriores', rotas: anteriores },
  ];
  return grupos.filter((g) => g.rotas.length > 0);
}

/** Confirmação de concluir: texto único, usado pela ação do recurso `crm_rotas` e pelo ecrã /rotas (#359). */
export const CONFIRMAR_CONCLUIR_ROTA = { titulo: 'Concluir a rota?', texto: 'Terminar a execução não significa que os objetivos foram atingidos.', rotulo: 'Concluir' } as const;

/** Confirmação que o botão pede antes de executar a ação (só concluir pede); `null` = executa logo. */
export function confirmacaoDaAcaoRota(acao: 'iniciar' | 'concluir'): typeof CONFIRMAR_CONCLUIR_ROTA | null {
  return acao === 'concluir' ? CONFIRMAR_CONCLUIR_ROTA : null;
}

/** Ação que o botão da rota oferece: só o servidor decide (permissão, estado); aqui só se escolhe qual mostrar. */
export function acaoDaRota(rota: Pick<RotaEcra, 'status_execucao' | 'arquivado'>): 'iniciar' | 'concluir' | null {
  if (rota.arquivado) return null;
  if (rota.status_execucao === 'PLANEADA') return 'iniciar';
  if (rota.status_execucao === 'INICIADA') return 'concluir';
  return null;
}

/** Contagem por execução para o resumo do topo. */
export function contarRotas(rotas: readonly RotaEcra[]): { PLANEADA: number; INICIADA: number; CONCLUIDA: number } {
  const c = { PLANEADA: 0, INICIADA: 0, CONCLUIDA: 0 };
  for (const r of rotas) {
    if (r.arquivado) continue;
    if (r.status_execucao === 'INICIADA') c.INICIADA += 1;
    else if (r.status_execucao === 'CONCLUIDA') c.CONCLUIDA += 1;
    else c.PLANEADA += 1;
  }
  return c;
}
