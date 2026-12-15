/** Regras puras do ecrã das entregas e retornos (réplica de Entregas.jsx): o servidor limita ao que a pessoa vê; isto só organiza o que veio. */
export type EntregaEcra = {
  id: string;
  numero?: string;
  status?: string;
  data_prevista?: string | null;
  motorista_id?: string | null;
  endereco_entrega?: string | null;
  arquivado?: boolean;
};

export type RetornoEcra = {
  id: string;
  status?: string;
  quantidade?: number | string | null;
  quantidade_retida_un?: number | string | null;
  arquivado?: boolean;
};

export type GrupoEntregas = { chave: 'em_rota' | 'atrasadas' | 'hoje' | 'proximas' | 'concluidas'; rotulo: string; entregas: EntregaEcra[] };

const porData = (a: EntregaEcra, b: EntregaEcra) => String(a.data_prevista ?? '9999').localeCompare(String(b.data_prevista ?? '9999')) || String(a.numero ?? '').localeCompare(String(b.numero ?? ''));
const abertaPlaneada = (e: EntregaEcra) => e.status === 'PLANEADA';
const num = (v: number | string | null | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/**
 * Separa as entregas em: em rota, atrasadas (planeadas com data passada), hoje, próximas (planeadas depois de hoje ou sem data) e
 * concluídas (entregues, parciais, recusadas, canceladas; a mais recente primeiro). Arquivadas não aparecem; grupos vazios saem.
 */
export function agruparEntregas(entregas: readonly EntregaEcra[], hoje: string): GrupoEntregas[] {
  const vivas = entregas.filter((e) => !e.arquivado);
  const planeadas = vivas.filter(abertaPlaneada);
  const grupos: GrupoEntregas[] = [
    { chave: 'em_rota', rotulo: 'Em rota', entregas: vivas.filter((e) => e.status === 'EM_ROTA').sort(porData) },
    { chave: 'atrasadas', rotulo: 'Atrasadas', entregas: planeadas.filter((e) => !!e.data_prevista && e.data_prevista < hoje).sort(porData) },
    { chave: 'hoje', rotulo: 'Hoje', entregas: planeadas.filter((e) => e.data_prevista === hoje).sort(porData) },
    { chave: 'proximas', rotulo: 'Próximas', entregas: planeadas.filter((e) => !e.data_prevista || e.data_prevista > hoje).sort(porData) },
    { chave: 'concluidas', rotulo: 'Concluídas', entregas: vivas.filter((e) => e.status !== 'EM_ROTA' && !abertaPlaneada(e)).sort((a, b) => porData(b, a)) },
  ];
  return grupos.filter((g) => g.entregas.length > 0);
}

/** Ação que o botão rápido da entrega oferece: só «sair» (as outras pedem motivo ou quantidades e fazem-se na ficha). */
export function acaoRapidaEntrega(e: Pick<EntregaEcra, 'status' | 'arquivado' | 'motorista_id'>): 'sair' | null {
  return !e.arquivado && e.status === 'PLANEADA' ? 'sair' : null;
}

export type AcaoEntrega = { chave: 'sair' | 'entregar' | 'recusar' | 'cancelar'; rotulo: string; pedeMotivo: boolean };

/**
 * Ações disponíveis no próprio ecrã, pelo estado (as mesmas do recurso `kubuka_entregas`): planeada → sair ou cancelar;
 * em rota → confirmar entrega ou cliente recusou. Recusar e cancelar exigem motivo (o servidor recusa sem ele).
 */
export function acoesEntrega(e: Pick<EntregaEcra, 'status' | 'arquivado'>): AcaoEntrega[] {
  if (e.arquivado) return [];
  if (e.status === 'PLANEADA') return [{ chave: 'sair', rotulo: 'Saiu', pedeMotivo: false }, { chave: 'cancelar', rotulo: 'Cancelar', pedeMotivo: true }];
  if (e.status === 'EM_ROTA') return [{ chave: 'entregar', rotulo: 'Entregue', pedeMotivo: false }, { chave: 'recusar', rotulo: 'Recusou', pedeMotivo: true }];
  return [];
}

/** Motivo pronto a gravar: sem espaços nas pontas, não vazio e até 500 caracteres; senão `null`. */
export function motivoEntrega(texto: string): string | null {
  const t = texto.trim();
  return t.length > 0 && t.length <= 500 ? t : null;
}

/** Contagem do resumo do topo; «sem motorista» só conta entregas ainda por fazer. */
export function contarEntregas(entregas: readonly EntregaEcra[]): { planeadas: number; emRota: number; semMotorista: number } {
  const c = { planeadas: 0, emRota: 0, semMotorista: 0 };
  for (const e of entregas) {
    if (e.arquivado) continue;
    if (e.status === 'PLANEADA') c.planeadas += 1;
    if (e.status === 'EM_ROTA') c.emRota += 1;
    if ((e.status === 'PLANEADA' || e.status === 'EM_ROTA') && !e.motorista_id) c.semMotorista += 1;
  }
  return c;
}

/** Retornos por tratar: por receber (pendente ou recebida em parte) e unidades retidas à espera de inspeção/libertação. */
export function resumoRetornos(retornos: readonly RetornoEcra[]): { porReceber: number; comRetido: number; unidadesRetidas: number } {
  const r = { porReceber: 0, comRetido: 0, unidadesRetidas: 0 };
  for (const x of retornos) {
    if (x.arquivado || x.status === 'ANULADA') continue;
    if (x.status === 'PENDENTE' || x.status === 'RECEBIDA_PARCIAL') r.porReceber += 1;
    const retida = num(x.quantidade_retida_un);
    if (retida > 0) {
      r.comRetido += 1;
      r.unidadesRetidas += retida;
    }
  }
  return r;
}
