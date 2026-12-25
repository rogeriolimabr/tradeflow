'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarRoteirosDiarios, progressoDoRoteiro, resumoDeRoteirosDiarios, type RoteiroDiarioEcra } from '@/modulos/campo/roteiros-diarios-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
const ESTADO: Record<string, string> = { em_andamento: 'em andamento', pendente: 'pendente', concluido: 'concluído' };
/** Roteiros diários: só leitura. */
export function PaginaRoteirosDiariosCampo() {
  const carga = useCarregar(() => recursos.listar('roteiros_diarios', { por_pagina: 200 }), []) as Carga<{ itens: RoteiroDiarioEcra[]; total?: number }>;
  const registos = ordenarRoteirosDiarios(carga.dados?.itens ?? []);
  const r = resumoDeRoteirosDiarios(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Roteiros diários" descricao="Roteiro de cada colaborador por dia; em andamento primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem roteiros" texto="Os roteiros diários aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.emAndamento} em andamento · {r.pendentes} pendente(s) · {r.concluidos} concluído(s) · {r.lojasVisitadas}/{r.lojasPrevistas} lojas visitadas</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.colaborador_nome || 'Sem colaborador'} · {p.data ?? 'sem data'}</p>
                <p className="text-muted-foreground text-xs">{ESTADO[p.status ?? ''] ?? p.status ?? 'sem estado'} · {p.lojas_visitadas ?? 0}/{p.total_lojas ?? 0} lojas · {progressoDoRoteiro(p)} %</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
