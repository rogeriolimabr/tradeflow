'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarObservacoes, resumoDeObservacoes, type ObservacaoEcra } from '@/modulos/campo/observacoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Observações do campo (réplica do app Campo): só leitura; mais recentes primeiro (o servidor decide o que cada perfil vê). */
export function PaginaObservacoesCampo() {
  const carga = useCarregar(() => recursos.listar('observacoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: ObservacaoEcra[]; total?: number }>;
  const registos = ordenarObservacoes(carga.dados?.itens ?? []);
  const r = resumoDeObservacoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Observações do campo" descricao="Notas das ações, com o que o cliente pode ver." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem observações" texto="As observações registadas nas ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.total} observação(ões) · {r.visiveisAoCliente} visível(is) ao cliente · {r.internas} interna(s)</h2>
          <ul className="grid gap-2">
            {registos.map((o) => (
              <li key={o.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm">{o.texto ?? ''}</p>
                <p className="text-muted-foreground mt-1 text-xs">{o.acao_nome ?? 'Sem ação'} · {o.tipo ?? '—'} · {o.autor_nome ?? 'Sem autor'}{o.colaborador_nome ? ` · ${o.colaborador_nome}` : ''}{o.loja_nome ? ` · ${o.loja_nome}` : ''} · {o.data ?? '—'}{o.visivel_cliente ? ' · visível ao cliente' : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
