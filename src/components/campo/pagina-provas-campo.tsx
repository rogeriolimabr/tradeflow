'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarProvas, totaisPorProduto, type ProvaEcra } from '@/modulos/campo/provas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Provas do campo (réplica do app Campo): só leitura; produtos provados, com total por produto (as regras são do servidor). */
export function PaginaProvasCampo() {
  const carga = useCarregar(() => recursos.listar('provas_campo', { por_pagina: 200 }), []) as Carga<{ itens: ProvaEcra[]; total?: number }>;
  const registos = ordenarProvas(carga.dados?.itens ?? []);

  return (
    <div>
      <CabecalhoPagina titulo="Provas do campo" descricao="Produtos provados pelos consumidores nas ações." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem provas" texto="As provas registadas nas ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <ul className="grid gap-1 text-sm">
            {totaisPorProduto(registos).map((t) => <li key={t.produto}>{t.produto}: {t.quantidade} em {t.registos} registo(s)</li>)}
          </ul>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.produto_nome ?? 'Sem produto'} · {p.quantidade ?? 0}{p.unidade ? ` ${p.unidade}` : ''}</p>
                <p className="text-muted-foreground text-xs">{p.acao_nome ?? 'Sem ação'} · {p.promotora_nome ?? 'Sem promotora'} · {p.local ?? 'Sem local'} · {p.data ?? '—'}</p>
                {p.feedback_consumidor && <p className="text-muted-foreground mt-1 text-xs">Consumidor: {p.feedback_consumidor}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
