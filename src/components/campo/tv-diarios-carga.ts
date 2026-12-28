import { recursos } from '@/lib/api';
import { paginarDiariosDoMes, type DiarioPodioTv } from '@/modulos/campo/tv-ecra';

/** Diários FINALIZADOS do mês: o servidor só filtra por igualdade, por isso pagina-se do mais recente até sair do mês. */
export function diariosFinalizadosDoMes(mes: string): Promise<{ itens: DiarioPodioTv[]; total: number }> {
  return paginarDiariosDoMes(mes, (pagina) => recursos.listar('registos_diarios', { status: 'FINALIZADO', ordenar: '-data', por_pagina: 200, pagina }) as Promise<{ itens: DiarioPodioTv[]; total?: number }>);
}
