'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPedidosMaterial, resumoDePedidosMaterial, type PedidoMaterialEcra } from '@/modulos/campo/materiais-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pedidos de material das promotoras (réplica do app Campo): só leitura; pendentes primeiro (aprovar, rejeitar e atender são do servidor). */
export function PaginaPedidosMaterialCampo() {
  const carga = useCarregar(() => recursos.listar('solicitacoes_material', { por_pagina: 200 }), []) as Carga<{ itens: PedidoMaterialEcra[]; total?: number }>;
  const registos = ordenarPedidosMaterial(carga.dados?.itens ?? []);
  const r = resumoDePedidosMaterial(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Pedidos de material" descricao="Material pedido pelas promotoras, a decidir pela supervisão." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos de material aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.pendentes} pendente(s) · {r.aprovados} aprovado(s) · {r.atendidos} atendido(s) · {r.rejeitados} rejeitado(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.material_nome ?? 'Sem material'} · {p.quantidade ?? 0}{p.unidade ? ` ${p.unidade}` : ''} · {p.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{p.acao_nome ?? 'Sem ação'}{p.ponto ? ` · ${p.ponto}` : ''} · {p.colaborador_nome ?? 'Sem autor'} · {p.data ?? '—'}{p.decidido_por_nome ? ` · decidido por ${p.decidido_por_nome}` : ''}</p>
                {p.motivo && <p className="text-muted-foreground mt-1 text-xs">{p.motivo}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
