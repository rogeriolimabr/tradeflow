// Rota de hoje do supervisor (réplica de carregarRotaSupervisorHoje do Base44): regras puras.
export type EstadoRotaSupervisor = 'falta_bater' | 'em_loja' | 'saiu' | 'sem_registo';
export interface LojaSupervisao { id: string; nome: string; supervisor?: string | null; promotor_nome?: string | null }
export interface CheckHoje { loja_id?: string | null; loja?: string | null; hora_chegada?: string | null; hora_saida?: string | null }
export interface LinhaRotaSupervisor {
  loja_id: string; loja_nome: string; promotora_nome: string; hora_chegada: string; hora_saida: string; estado: EstadoRotaSupervisor;
}
export interface RotaSupervisor { tem_rota: boolean; lojas: LinhaRotaSupervisor[] }

const norm = (v: string | null | undefined): string => String(v ?? '').trim().toLowerCase();

/** Lojas do supervisor: o campo `supervisor` da loja bate (sem maiúsculas) com algum dos seus nomes. */
export function lojasDoSupervisor(lojas: readonly LojaSupervisao[], nomes: readonly string[]): LojaSupervisao[] {
  const alvo = new Set(nomes.map(norm).filter(Boolean));
  return lojas.filter((l) => alvo.has(norm(l.supervisor)));
}

/** Estado da loja hoje: chegou sem sair = em_loja; chegou e saiu = saiu; sem promotora = sem_registo; senão falta_bater. */
export function estadoRotaSupervisor(promotora: string, chegada: string, saida: string): EstadoRotaSupervisor {
  if (chegada && !saida) return 'em_loja';
  if (chegada && saida) return 'saiu';
  if (!promotora) return 'sem_registo';
  return 'falta_bater';
}

/**
 * Monta a rota: só lojas atribuídas ao supervisor; sem lojas = tem_rota false.
 * Ordem: primeiro as do roteiro diário (na ordem dele), depois as restantes por nome.
 */
export function rotaSupervisorHoje(
  lojas: readonly LojaSupervisao[],
  nomesSupervisor: readonly string[],
  checksHoje: readonly CheckHoje[],
  ordemRoteiro: readonly string[],
): RotaSupervisor {
  const minhas = lojasDoSupervisor(lojas, nomesSupervisor);
  if (minhas.length === 0) return { tem_rota: false, lojas: [] };
  const linhas = minhas.map((l): LinhaRotaSupervisor => {
    const check = checksHoje.find((c) => (l.id && c.loja_id === l.id) || (l.nome && c.loja && norm(c.loja) === norm(l.nome)));
    const promotora = l.promotor_nome ?? '';
    const chegada = check?.hora_chegada ?? '';
    const saida = check?.hora_saida ?? '';
    return { loja_id: l.id, loja_nome: l.nome, promotora_nome: promotora, hora_chegada: chegada, hora_saida: saida, estado: estadoRotaSupervisor(promotora, chegada, saida) };
  });
  linhas.sort((a, b) => {
    const ia = ordemRoteiro.indexOf(a.loja_id);
    const ib = ordemRoteiro.indexOf(b.loja_id);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.loja_nome.localeCompare(b.loja_nome);
  });
  return { tem_rota: true, lojas: linhas };
}
