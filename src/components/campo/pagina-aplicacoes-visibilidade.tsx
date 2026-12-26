'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarAplicacoesVis, resumoDeAplicacoesVis, type AplicacaoVisEcra } from '@/modulos/campo/aplicacoes-vis-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type LojaNome = { id: string; nome?: string | null };
type Aplicacao = AplicacaoVisEcra & { loja_id?: string | null; marca?: string | null; posicao?: string | null };

/** Aplicações de material nas visitas de visibilidade (réplica do app Campo): só leitura; mais recentes primeiro. */
export function PaginaAplicacoesVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_aplicacoes', { por_pagina: 200 }), []) as Carga<{ itens: Aplicacao[]; total?: number }>;
  const lojas = useCarregar(() => recursos.listar('lojas', { por_pagina: 200 }), []) as Carga<{ itens: LojaNome[]; total?: number }>;
  const nomes = new Map((lojas.dados?.itens ?? []).map((l) => [l.id, l.nome ?? '']));
  const registos = ordenarAplicacoesVis(carga.dados?.itens ?? []);
  const r = resumoDeAplicacoesVis(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Aplicações de material" descricao="Material de visibilidade instalado nas lojas, com fotografia." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={lojas.dados?.total} carregados={lojas.dados?.itens?.length} nomes="lojas" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem aplicações" texto="As aplicações de material aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} aplicação(ões) · {r.unidades} unidade(s) · {r.semFotoDepois} sem foto depois</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.tipo ?? '—'} · {a.quantidade ?? 0} un. · {(a.loja_id && nomes.get(a.loja_id)) || 'Loja sem nome'}</p>
                <p className="text-muted-foreground text-xs">{a.marca ?? 'Sem marca'}{a.posicao ? ` · ${a.posicao}` : ''} · {a.data_hora ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
