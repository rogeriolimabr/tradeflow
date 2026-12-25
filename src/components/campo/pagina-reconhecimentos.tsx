'use client';

import { useSessao } from '@/components/app/sessao';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { dataDeLuanda } from '@/modulos/campo/regras';
import { ordenarReconhecimentos, resumoDeReconhecimentos, type ReconhecimentoEcra } from '@/modulos/campo/reconhecimentos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Reconhecimentos entre colegas (réplica do app Campo): só leitura; o servidor fixa quem deu, o dia e a hora, e cada um só vê os seus. */
export function PaginaReconhecimentos() {
  const { usuario } = useSessao();
  const carga = useCarregar(() => recursos.listar('reconhecimentos_peer', { por_pagina: 100 }), []) as Carga<{ itens: ReconhecimentoEcra[]; total?: number }>;
  const registos = ordenarReconhecimentos(carga.dados?.itens ?? []);
  const r = resumoDeReconhecimentos(registos, (usuario as { colaborador_id?: string } | null)?.colaborador_id, dataDeLuanda());

  return (
    <div>
      <CabecalhoPagina titulo="Reconhecimentos" descricao="Selos que os colegas dão uns aos outros, com o motivo." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem reconhecimentos" texto="Os selos dados ou recebidos por si aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.total} reconhecimento(s) · {r.hoje} hoje · {r.dados} dado(s) · {r.recebidos} recebido(s)</h2>
          <ul className="grid gap-2">
            {registos.map((x) => (
              <li key={x.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{x.selo_nome || x.selo_codigo || 'Selo'} · {x.de_nome || 'Colega'} → {x.para_nome || 'Colega'}</p>
                <p className="text-muted-foreground text-xs">{x.dia ?? 'sem dia'}{x.motivo ? ` · ${x.motivo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
