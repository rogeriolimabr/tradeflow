'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarFaturas, resumoDeFaturas, ROTULO_ESTADO_FATURA, type FaturaEcra } from '@/modulos/campo/faturas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Faturas de troca (réplica do app Campo): só leitura; conferir e anular continua na ficha, com as travas do servidor. */
export function PaginaFaturasTroca() {
  const carga = useCarregar(() => recursos.listar('faturas_troca', { por_pagina: 100 }), []) as Carga<{ itens: FaturaEcra[]; total?: number }>;
  const faturas = ordenarFaturas(carga.dados?.itens ?? []);
  const r = resumoDeFaturas(faturas);

  return (
    <div>
      <CabecalhoPagina titulo="Faturas de troca" descricao="Faturas por conferir, válidas e anuladas." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !faturas.length && <EstadoVazio titulo="Sem faturas" texto="As faturas registadas nas trocas aparecem aqui." acao={null} />}
      {faturas.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.porConferir} por conferir · {r.validas} válida(s) · {r.anuladas} anulada(s) · {r.valorValidoKz} Kz válidos{r.fotosRepetidas ? ` · ${r.fotosRepetidas} foto(s) repetida(s)` : ''}</h2>
          <ul className="grid gap-2">
            {faturas.map((f) => (
              <li key={f.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{f.numero_original ?? '—'} · {f.loja_nome ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{(f.data ?? f.data_fatura ?? '').slice(0, 10) || '—'} · {ROTULO_ESTADO_FATURA[f.estado] ?? f.estado} · {f.valor_kz ?? 0} Kz{f.promotora_nome ? ` · ${f.promotora_nome}` : ''}{f.foto_reutilizada_mesma_fatura ? ' · foto repetida' : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
