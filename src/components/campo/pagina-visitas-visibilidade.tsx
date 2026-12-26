'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarVisitasVis, resumoDeVisitasVis, type VisitaVisEcra } from '@/modulos/campo/visitas-vis-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type LojaNome = { id: string; nome?: string | null };

/** Visitas de visibilidade PDV (réplica do app Campo): só leitura; dia mais recente primeiro, sem check-out à frente (hora e distância são do servidor). */
export function PaginaVisitasVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_visitas', { por_pagina: 200 }), []) as Carga<{ itens: VisitaVisEcra[]; total?: number }>;
  const lojas = useCarregar(() => recursos.listar('lojas', { por_pagina: 200 }), []) as Carga<{ itens: LojaNome[]; total?: number }>;
  const nomes = new Map((lojas.dados?.itens ?? []).map((l) => [l.id, l.nome ?? '']));
  const registos = ordenarVisitasVis(carga.dados?.itens ?? []);
  const r = resumoDeVisitasVis(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Visitas de visibilidade" descricao="Check-in e check-out nas lojas, com a distância validada no servidor." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={lojas.dados?.total} carregados={lojas.dados?.itens?.length} nomes="lojas" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem visitas" texto="As visitas de visibilidade às lojas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} visita(s) · {r.semCheckout} sem check-out · {r.foraDoRaio} fora do raio · {r.semReferencia} loja(s) sem referência GPS</p>
          <ul className="grid gap-2">
            {registos.map((v) => (
              <li key={v.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{(v.loja_id && nomes.get(v.loja_id)) || 'Loja sem nome'} · {v.data ?? '—'} · {v.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">Entrada {v.checkin_em ?? '—'} · saída {v.checkout_em ?? '—'}{v.distancia_loja_m != null ? ` · ${v.distancia_loja_m} m da loja` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
