'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { nomeDoDia, ordenarFolgas, resumoDeFolgas, type FolgaEcra } from '@/modulos/campo/folgas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Folgas da empresa (réplica de Empresa.folgas_semanais): só leitura; a escala das ações não usa estes dias. */
export function PaginaFolgas() {
  const carga = useCarregar(() => recursos.listar('folgas_empresa', { por_pagina: 50 }), []) as Carga<{ itens: FolgaEcra[]; total?: number }>;
  const registos = ordenarFolgas(carga.dados?.itens ?? []);

  return (
    <div>
      <CabecalhoPagina titulo="Folgas da empresa" descricao="Dias da semana sem trabalho para toda a empresa." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem folgas" texto="Os dias de folga coletiva aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium">{resumoDeFolgas(registos)}</h2>
          <ul className="grid gap-2">
            {registos.map((f) => <li key={f.id} className="bg-card rounded-xl border p-3 text-sm">{nomeDoDia(f.dia)} · {f.ativo === false ? 'inativa' : 'ativa'}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
