'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarFotos, resumoDeFotos, type FotoEcra } from '@/modulos/campo/fotos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Fotos da ação (réplica do app Campo): só leitura; as por classificar e as falhadas primeiro (as regras são do servidor). */
export function PaginaFotosCampo() {
  const carga = useCarregar(() => recursos.listar('fotos_acao', { por_pagina: 200 }), []) as Carga<{ itens: FotoEcra[]; total?: number }>;
  const registos = ordenarFotos(carga.dados?.itens ?? []);
  const r = resumoDeFotos(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Fotos da ação" descricao="Evidência fotográfica das ações: o que falta classificar ou enviar aparece primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem fotos" texto="As fotos tiradas nas ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.porClassificar} por classificar · {r.falhadas} falhada(s) · {r.porEnviar} por enviar · {r.enviadas} enviada(s)</h2>
          <ul className="grid gap-2">
            {registos.map((f) => (
              <li key={f.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{f.acao_nome ?? 'Sem ação'} · {f.tipo ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{f.estado ?? '—'} · {f.ponto_nome ?? 'Sem loja'} · {f.promotora_nome ?? 'Sem promotora'} · {f.data_local ?? '—'} {f.hora_local ?? ''}{f.referencia ? ` · ${f.referencia}` : ''}{f.origem === 'OFFLINE' ? ' · offline' : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
