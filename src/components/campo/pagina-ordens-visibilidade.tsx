'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { emAtraso, ordenarOrdensVis, resumoDeOrdensVis, ROTULO_ESTADO_ORDEM, ROTULO_TIPO_TRABALHO, type OrdemVisEcra } from '@/modulos/campo/ordens-vis-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type LojaNome = { id: string; nome?: string | null };

/** Ordens de visibilidade PDV (réplica do app Campo): só leitura; pendentes primeiro, prazo mais próximo à frente. */
export function PaginaOrdensVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_ordens', { por_pagina: 200 }), []) as Carga<{ itens: OrdemVisEcra[]; total?: number }>;
  const lojas = useCarregar(() => recursos.listar('lojas', { por_pagina: 200 }), []) as Carga<{ itens: LojaNome[]; total?: number }>;
  const nomes = new Map((lojas.dados?.itens ?? []).map((l) => [l.id, l.nome ?? '']));
  const hoje = new Date().toISOString().slice(0, 10);
  const registos = ordenarOrdensVis(carga.dados?.itens ?? []);
  const r = resumoDeOrdensVis(registos, hoje);

  return (
    <div>
      <CabecalhoPagina titulo="Ordens de visibilidade" descricao="Trabalhos de visibilidade pedidos para cada loja." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={lojas.dados?.total} carregados={lojas.dados?.itens?.length} nomes="lojas" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem ordens" texto="As ordens de visibilidade para as lojas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.pendentes} pendente(s) · {r.emAtraso} em atraso · {r.feitas} feita(s) · {r.naoFeitas} não feita(s)</p>
          <ul className="grid gap-2">
            {registos.map((o) => (
              <li key={o.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{(o.loja_id && nomes.get(o.loja_id)) || 'Loja sem nome'} · {ROTULO_TIPO_TRABALHO[o.tipo_trabalho ?? ''] ?? o.tipo_trabalho ?? '—'} · {ROTULO_ESTADO_ORDEM[o.estado ?? 'PENDENTE'] ?? o.estado}</p>
                <p className="text-muted-foreground text-xs">{o.material ?? '—'}{o.quantidade != null ? ` × ${o.quantidade}` : ''} · prazo {o.prazo ?? '—'}{emAtraso(o, hoje) ? ' (em atraso)' : ''}{o.estado === 'NAO_FEITA' && o.motivo ? ` · ${o.motivo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
