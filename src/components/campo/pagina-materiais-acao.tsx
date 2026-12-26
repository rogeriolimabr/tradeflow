'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarMateriais, resumoDeMateriais, type MaterialAcaoEcra } from '@/modulos/campo/materiais-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type AcaoNome = { id: string; nome?: string | null };

/** Materiais das ações (réplica do app Campo): só leitura; por tratar primeiro, custo total em Kz (o custo calcula-se no servidor). */
export function PaginaMateriaisAcao() {
  const carga = useCarregar(() => recursos.listar('materiais_acao', { por_pagina: 200 }), []) as Carga<{ itens: MaterialAcaoEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoNome[]; total?: number }>;
  const nomes = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const registos = ordenarMateriais(carga.dados?.itens ?? []);
  const r = resumoDeMateriais(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Materiais das ações" descricao="Materiais necessários a cada ação, com custo e estado." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem materiais" texto="Os materiais registados nas ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.itens} material(ais) · {r.emFalta} em falta · custo total {r.custoTotal} Kz</p>
          <ul className="grid gap-2">
            {registos.map((m) => (
              <li key={m.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{m.item ?? 'Sem nome'} · {m.qtd_disponivel ?? 0}/{m.qtd_necessaria ?? 0} · {m.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{(m.acao_id && nomes.get(m.acao_id)) || 'Sem ação'} · {m.custo_total ?? 0} Kz{m.fornecedor ? ` · ${m.fornecedor}` : ''}{m.local_colocacao ? ` · ${m.local_colocacao}` : ''}{m.data_entrega_prevista ? ` · entrega ${m.data_entrega_prevista}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
