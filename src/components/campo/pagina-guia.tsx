'use client';

import { useState } from 'react';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { FUNCOES_GUIA } from '@/modulos/campo/guias-avisos';
import { semanasComGuia, slidesDaSemana, type SlideBruto } from '@/modulos/campo/guia-ecra';

type Semana = { id: string; semana: number; tema: string; descricao?: string | null; ativo?: boolean | null };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Guia do campo (réplica de GuiaSemanaCampo/GuiaSlideCampo): só leitura; semana a semana, os passos e bloqueios de cada função. */
export function PaginaGuia() {
  const semanas = useCarregar(() => recursos.listar('guias_semana_campo', { por_pagina: 100 }), []) as Carga<{ itens: Semana[]; total?: number }>;
  const slides = useCarregar(() => recursos.listar('guias_slide_campo', { por_pagina: 200 }), []) as Carga<{ itens: SlideBruto[]; total?: number }>;
  const [funcao, setFuncao] = useState('');
  const [escolhida, setEscolhida] = useState(0);
  const todos = slides.dados?.itens ?? [];
  const disponiveis = semanasComGuia(todos, funcao);
  const semana = disponiveis.includes(escolhida) ? escolhida : (disponiveis[0] ?? 0);
  const temaDe = (n: number) => (semanas.dados?.itens ?? []).find((x) => Number(x.semana) === n && x.ativo !== false)?.tema ?? '';
  const doDia = semana ? slidesDaSemana(todos, semana, funcao) : [];

  return (
    <div>
      <CabecalhoPagina titulo="Guia do campo" descricao="Passos e cuidados de cada semana, por função." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {(semanas.erro || slides.erro) && <ErroCarga erro={(semanas.erro ?? slides.erro) as Error} aoTentar={() => { semanas.recarregar(); slides.recarregar(); }} />}
      <AvisoListaParcial total={semanas.dados?.total} carregados={semanas.dados?.itens?.length} />
      <AvisoListaParcial total={slides.dados?.total} carregados={slides.dados?.itens?.length} />
      {slides.carregando && !slides.dados && <Carregando />}
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="funcao-guia" className="text-muted-foreground mb-1 block text-xs">Função</label>
          <select id="funcao-guia" className="border-input bg-background h-9 rounded-md border px-3 text-sm" value={funcao} onChange={(e) => setFuncao(e.target.value)}>
            <option value="">Todas</option>
            {FUNCOES_GUIA.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="flex gap-1" role="tablist" aria-label="Semana">
          {disponiveis.map((n) => (
            <button key={n} type="button" role="tab" aria-selected={n === semana} className={`h-9 rounded-md border px-3 text-sm ${n === semana ? 'bg-primary text-primary-foreground' : 'bg-background'}`} onClick={() => setEscolhida(n)}>Semana {n}</button>
          ))}
        </div>
      </div>
      {slides.dados && !disponiveis.length && <EstadoVazio titulo="Sem guia" texto="Quando a gestão publicar o guia, os passos aparecem aqui." acao={null} />}
      {semana > 0 && temaDe(semana) && <p className="mb-2 text-sm font-medium">{temaDe(semana)}</p>}
      <ul className="grid gap-2">
        {doDia.map((x) => (
          <li key={x.id} className="bg-card rounded-xl border p-3">
            <p className="mb-1 text-sm font-medium">{x.titulo}</p>
            {x.passos.length > 0 && <ol className="list-decimal pl-5 text-sm">{x.passos.map((p, i) => <li key={i}>{p}</li>)}</ol>}
            {x.bloqueios.map((b, i) => <p key={i} className="mt-1 text-sm text-red-700">⚠ {b.msg}</p>)}
            {x.exemplo && <p className="text-muted-foreground mt-1 text-xs whitespace-pre-line">Exemplo: {x.exemplo}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
