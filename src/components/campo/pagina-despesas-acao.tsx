'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { despesasPorAcao, totaisDeDespesas, type DespesaEcra } from '@/modulos/campo/despesas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type AcaoNome = { id: string; nome?: string | null };

/** Despesas das ações (réplica do app Campo): só leitura; planeado, realizado e diferença em Kz por ação (a ação soma no servidor). */
export function PaginaDespesasAcao() {
  const carga = useCarregar(() => recursos.listar('despesas_acao', { por_pagina: 200 }), []) as Carga<{ itens: DespesaEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoNome[]; total?: number }>;
  const nomes = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const registos = carga.dados?.itens ?? [];
  const grupos = despesasPorAcao(registos, (id) => nomes.get(id));
  const t = totaisDeDespesas(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Despesas das ações" descricao="Quanto se previu e quanto se gastou em cada ação, em Kz." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem despesas" texto="As despesas registadas nas ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">Planeado {t.planeado} Kz · realizado {t.realizado} Kz · diferença {t.diferenca} Kz</h2>
          <ul className="grid gap-2">
            {grupos.map((g) => (
              <li key={g.acaoId} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.nome}</p>
                <p className="text-muted-foreground text-xs">Planeado {g.planeado} Kz · realizado {g.realizado} Kz · diferença {g.diferenca} Kz · {g.itens.length} item(ns)</p>
                <ul className="text-muted-foreground mt-1 text-xs">
                  {g.itens.map((d) => <li key={d.id}>{d.data ?? 'sem data'} · {d.categoria ?? 'outros'} · {d.descricao_item || 'Item'} · {Number(d.valor_realizado ?? 0)}/{Number(d.valor_planejado ?? 0)} Kz</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
