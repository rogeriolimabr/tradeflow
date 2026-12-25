'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarSelos, resumoDeSelos, ROTULO_SELO, type SeloEcra } from '@/modulos/campo/selos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Selos de conquista (réplica do app Campo): só leitura; nome, pontos e estado vêm do servidor e só a supervisão decide. */
export function PaginaSelos() {
  const carga = useCarregar(() => recursos.listar('selos_conquista_campo', { por_pagina: 200 }), []) as Carga<{ itens: SeloEcra[]; total?: number }>;
  const registos = ordenarSelos(carga.dados?.itens ?? []);
  const r = resumoDeSelos(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Selos de conquista" descricao="Selos ganhos por promotoras e lojas, os por decidir primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem selos" texto="Os selos conquistados aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.porDecidir} por decidir · {r.aprovados} aprovado(s) · {r.recusados} recusado(s) · {r.pontos} ponto(s)</h2>
          <ul className="grid gap-2">
            {registos.map((s) => (
              <li key={s.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{s.selo_nome || s.selo_codigo || 'Selo'} · {s.referencia_nome || 'n/d'}</p>
                <p className="text-muted-foreground text-xs">{ROTULO_SELO[String(s.estado)] ?? s.estado} · {s.periodo_key ?? 'sem dia'}{s.acao_nome ? ` · ${s.acao_nome}` : ''} · {Number(s.pontos ?? 0)} ponto(s){s.prova_descricao ? ` · ${s.prova_descricao}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
