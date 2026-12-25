'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { resumoPainel, type PesquisaBruta } from '@/modulos/campo/pesquisas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Colaborador = { id: string; nome?: string | null };

/** Painel de pesquisas do repositor (réplica do painel de PesquisaRepositorPadrao): só leitura, para a gestão; filtros por datas e pessoa. */
export function PaginaPesquisas() {
  const lista = useCarregar(() => recursos.listar('pesquisas_repositor', { por_pagina: 200, ordem: '-data' }), []) as Carga<{ itens: PesquisaBruta[]; total?: number }>;
  const equipa = useCarregar(() => recursos.listar('colaboradores', { por_pagina: 200 }), []) as Carga<{ itens: Colaborador[]; total?: number }>;
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [pessoa, setPessoa] = useState('');
  const nomes = useMemo(() => Object.fromEntries((equipa.dados?.itens ?? []).map((c) => [c.id, c.nome ?? ''])), [equipa.dados]);
  const resumo = useMemo(() => resumoPainel(lista.dados?.itens ?? [], { de, ate, pessoa }, nomes), [lista.dados, de, ate, pessoa, nomes]);
  const entrada = 'border-input bg-background h-9 rounded-md border px-3 text-sm';

  return (
    <div>
      <CabecalhoPagina titulo="Pesquisas do repositor" descricao="Relatórios do dia da equipa de campo." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      <AvisoListaParcial total={equipa.dados?.total} carregados={equipa.dados?.itens?.length} />
      {lista.carregando && !lista.dados && <Carregando />}
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div><label htmlFor="pq-de" className="text-muted-foreground mb-1 block text-xs">De</label><input id="pq-de" type="date" className={entrada} value={de} onChange={(e) => setDe(e.target.value)} /></div>
        <div><label htmlFor="pq-ate" className="text-muted-foreground mb-1 block text-xs">Até</label><input id="pq-ate" type="date" className={entrada} value={ate} onChange={(e) => setAte(e.target.value)} /></div>
        <div>
          <label htmlFor="pq-pessoa" className="text-muted-foreground mb-1 block text-xs">Pessoa</label>
          <select id="pq-pessoa" className={entrada} value={pessoa} onChange={(e) => setPessoa(e.target.value)}>
            <option value="">Todas</option>
            {(equipa.dados?.itens ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome ?? c.id}</option>)}
          </select>
        </div>
      </div>
      {lista.dados && (
        <p className="mb-3 text-sm">
          <strong>{resumo.total}</strong> enviadas · <strong>{resumo.comRuptura}</strong> com ruptura · <strong>{resumo.escolhaManual}</strong> com loja fora do histórico
        </p>
      )}
      {resumo.porPessoa.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2 text-xs">
          {resumo.porPessoa.map((x) => <li key={x.pessoa}><Badge variant="outline" className="">{x.pessoa}: {x.total}</Badge></li>)}
        </ul>
      )}
      {lista.dados && !resumo.linhas.length && <EstadoVazio titulo="Sem pesquisas" texto="As pesquisas enviadas no período aparecem aqui." acao={null} />}
      <ul className="grid gap-2">
        {resumo.linhas.map((l) => (
          <li key={l.id} className="bg-card rounded-xl border p-3 text-sm">
            <p className="font-medium">{l.pessoa} · {l.data}</p>
            {l.lojas.length > 0 && <p>Lojas: {l.lojas.join(', ')}</p>}
            <p>Ruptura total: {l.ruptura} · Abaixo do mínimo: {l.abaixoMinimo}</p>
            {l.escolhaManual && <p className="text-amber-700">Loja fora do histórico da pessoa</p>}
            {l.dificuldade && <p className="text-muted-foreground">Dificuldade: {l.dificuldade}</p>}
            <p className="text-muted-foreground">{l.semPlano ? 'Sem plano para amanhã' : l.amanha ? `Amanhã: ${l.amanha}` : ''}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
