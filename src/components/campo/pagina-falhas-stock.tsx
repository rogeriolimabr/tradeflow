'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarFalhas, resumoDeFalhas, ROTULO_SINCRONIZACAO, type FalhaEcra } from '@/modulos/campo/falhas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Falhas de stock (réplica do app Campo): só leitura; o servidor fixa protocolo, hora e autor e só a equipa resolve. */
export function PaginaFalhasStock() {
  const carga = useCarregar(() => recursos.listar('falhas_stock', { por_pagina: 100 }), []) as Carga<{ itens: FalhaEcra[]; total?: number }>;
  const falhas = ordenarFalhas(carga.dados?.itens ?? []);
  const r = resumoDeFalhas(falhas);

  return (
    <div>
      <CabecalhoPagina titulo="Falhas de stock" descricao="Gravações de stock que falharam no telemóvel, por resolver primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !falhas.length && <EstadoVazio titulo="Sem falhas" texto="As falhas de gravação do stock aparecem aqui." acao={null} />}
      {falhas.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.porResolver} por resolver · {r.permanentes} permanente(s) · {r.resolvidas} resolvida(s)</h2>
          <ul className="grid gap-2">
            {falhas.map((f) => (
              <li key={f.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{f.produto || 'Produto não indicado'}{f.protocolo_codigo ? ` · ${f.protocolo_codigo}` : ''}</p>
                <p className="text-muted-foreground text-xs">{f.etapa ?? 'Etapa n/d'} · {f.resolvido ? 'Resolvida' : (ROTULO_SINCRONIZACAO[String(f.status_sincronizacao)] ?? f.status_sincronizacao)} · {Number(f.tentativas ?? 1)} tentativa(s){f.usuario_nome ? ` · ${f.usuario_nome}` : ''}</p>
                {f.motivo && <p className="text-xs">{f.motivo}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
