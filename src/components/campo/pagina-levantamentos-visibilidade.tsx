'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarLevantamentosVis, resumoDeLevantamentosVis, type LevantamentoVisEcra } from '@/modulos/campo/levantamentos-vis-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type LojaNome = { id: string; nome?: string | null };
type Levantamento = LevantamentoVisEcra & { loja_id?: string | null; marca?: string | null; exposicao?: string | null };

/** Levantamentos de produto nas visitas de visibilidade (réplica do app Campo): só leitura; ruptura à frente. */
export function PaginaLevantamentosVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_levantamentos', { por_pagina: 200 }), []) as Carga<{ itens: Levantamento[]; total?: number }>;
  const lojas = useCarregar(() => recursos.listar('lojas', { por_pagina: 200 }), []) as Carga<{ itens: LojaNome[]; total?: number }>;
  const nomes = new Map((lojas.dados?.itens ?? []).map((l) => [l.id, l.nome ?? '']));
  const registos = ordenarLevantamentosVis(carga.dados?.itens ?? []);
  const r = resumoDeLevantamentosVis(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Levantamentos de visibilidade" descricao="Produtos vistos na prateleira em cada visita." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={lojas.dados?.total} carregados={lojas.dados?.itens?.length} nomes="lojas" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem levantamentos" texto="Os levantamentos feitos nas visitas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} levantamento(s) · {r.emRuptura} em ruptura · {r.comPreco} com preço observado</p>
          <ul className="grid gap-2">
            {registos.map((l) => (
              <li key={l.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{l.nome_produto ?? 'Produto sem nome'}{l.em_ruptura ? ' · em ruptura' : ''}</p>
                <p className="text-muted-foreground text-xs">{(l.loja_id && nomes.get(l.loja_id)) || 'Loja sem nome'} · prateleira {l.quantidade_prateleira ?? '—'}{l.preco_observado != null ? ` · ${l.preco_observado} Kz` : ''}{l.exposicao ? ` · ${l.exposicao}` : ''} · {l.data_hora ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
