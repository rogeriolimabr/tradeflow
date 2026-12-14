// Débito diário de TODAS as carteiras (T33e, réplica de debitoDiarioWallets do Base44): chama a ação `debitar_dia` de cada carteira,
// por isso as regras (mensalidade ÷ 30, uma vez por dia de Luanda, saldo pode ficar negativo) são as mesmas. Sem agendador: é chamado pela rota.
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { ErroCarteira } from './carteira-servidor.ts';

type Alvo = {
  store: { todos(recurso: string): Registro[] };
  registros: { executarAcao(usuario: Usuario, recurso: string, id: string, acao: string): unknown }; // tipo-unknown: devolução genérica da ação
};
type ResultadoAcao = { debitado?: boolean };

export type DebitoGeral = { carteiras: number; debitadas: number; ja_debitadas_ou_bloqueadas: number; sem_contrato: number; total_debitado_kz: number };

/** Só o administrador; carteiras arquivadas ficam de fora; sem contrato ativo conta à parte (não é erro). Repetir no mesmo dia não debita de novo. */
export function debitarCarteiras(s: Alvo, usuario: Usuario): DebitoGeral {
  if (!ehAdmin(usuario)) throw new ErroCarteira(403, 'Só o administrador debita as carteiras.');
  const r: DebitoGeral = { carteiras: 0, debitadas: 0, ja_debitadas_ou_bloqueadas: 0, sem_contrato: 0, total_debitado_kz: 0 };
  for (const c of s.store.todos('carteiras_cliente')) {
    if (c.arquivado) continue;
    r.carteiras += 1;
    try {
      const a = s.registros.executarAcao(usuario, 'carteiras_cliente', String(c.id), 'debitar_dia') as ResultadoAcao & { valor_kz?: number }; // tipo-unknown: devolução genérica da ação
      if (a.debitado) { r.debitadas += 1; r.total_debitado_kz += Number(a.valor_kz) || 0; } else r.ja_debitadas_ou_bloqueadas += 1;
    } catch (e) {
      if ((e as { status?: number }).status === 409) r.sem_contrato += 1; // tipo-unknown: erro HTTP do núcleo
      else throw e;
    }
  }
  return r;
}
