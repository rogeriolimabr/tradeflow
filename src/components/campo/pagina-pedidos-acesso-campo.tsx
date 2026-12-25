'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPedidosAcesso, resumoDePedidosAcesso, type PedidoAcessoEcra } from '@/modulos/campo/pedidos-acesso-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pedidos de acesso do campo (réplica do app Campo): só leitura; pendentes primeiro (aprovar e rejeitar são do servidor). */
export function PaginaPedidosAcessoCampo() {
  const carga = useCarregar(() => recursos.listar('pedidos_acesso_campo', { por_pagina: 200 }), []) as Carga<{ itens: PedidoAcessoEcra[]; total?: number }>;
  const registos = ordenarPedidosAcesso(carga.dados?.itens ?? []);
  const r = resumoDePedidosAcesso(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Pedidos de acesso" descricao="Pedidos de acesso e alertas de acesso negado." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos de acesso aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.pendentes} pendente(s) ({r.alertas} alerta(s) de acesso negado) · {r.tratados} tratado(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.nome ?? p.email ?? 'Sem nome'} · {p.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{p.email ?? 'Sem e-mail'} · {p.tipo === 'ALERTA_403' ? 'Alerta de acesso negado' : 'Pedido'}{p.rota ? ` · ${p.rota}` : ''}{p.resolvido_por_nome ? ` · tratado por ${p.resolvido_por_nome}` : ''}</p>
                {p.motivo && <p className="text-muted-foreground mt-1 text-xs">{p.motivo}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
