import { recursos } from '@/lib/api';
import type { DiarioPodioTv } from '@/modulos/campo/tv-ecra';

const POR_PAGINA = 200;
const MAX_PAGINAS = 10;

/**
 * Diários FINALIZADOS do mais recente para o mais antigo, página a página até sair do mês `mes` (AAAA-MM): o servidor só filtra por igualdade.
 * Se o limite de páginas for atingido, `total` é o do servidor (o aviso de lista parcial aparece); senão é o que foi carregado.
 */
export async function diariosFinalizadosDoMes(mes: string): Promise<{ itens: DiarioPodioTv[]; total: number }> {
  const itens: DiarioPodioTv[] = [];
  let totalServidor = 0;
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina += 1) {
    const r = (await recursos.listar('registos_diarios', { status: 'FINALIZADO', ordenar: '-data', por_pagina: POR_PAGINA, pagina })) as { itens: DiarioPodioTv[]; total?: number };
    if (pagina === 1) totalServidor = r.total ?? r.itens.length;
    itens.push(...r.itens);
    if (r.itens.length < POR_PAGINA || (r.itens[r.itens.length - 1]?.data ?? '') < `${mes}-01`) return { itens, total: itens.length };
  }
  return { itens, total: totalServidor };
}
