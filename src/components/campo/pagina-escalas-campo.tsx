'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { horarioDaEscala, ordenarEscalas, resumoDeEscalas, type EscalaEcra } from '@/modulos/campo/escalas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type AcaoNome = { id: string; nome?: string | null };

/** Escalas das ações (réplica do app Campo): só leitura; por dia, planeadas primeiro (a geração é do servidor). */
export function PaginaEscalasCampo() {
  const carga = useCarregar(() => recursos.listar('escalas_acao', { por_pagina: 200 }), []) as Carga<{ itens: EscalaEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoNome[]; total?: number }>;
  const nomes = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const registos = carga.dados?.itens ?? [];
  const r = resumoDeEscalas(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Escalas das ações" descricao="Quem trabalha em cada dia e onde." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem escalas" texto="As escalas geradas para as ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.planeadas} planeada(s) · {r.confirmadas} confirmada(s) · {r.substituidas} substituída(s) · {r.canceladas} cancelada(s)</h2>
          <ul className="grid gap-2">
            {ordenarEscalas(registos).map((e) => (
              <li key={e.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{e.data} · {e.pessoa_nome ?? 'Sem nome'}</p>
                <p className="text-muted-foreground text-xs">{nomes.get(String(e.acao_id ?? '')) || 'Sem ação'} · {e.ponto ?? 'sem ponto'} · {horarioDaEscala(e)} · {e.status}{e.substituto_nome ? ` · substituto: ${e.substituto_nome}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
