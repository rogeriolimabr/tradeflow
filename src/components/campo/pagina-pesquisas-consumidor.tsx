'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { contarRespostas, ordenarPesquisasConsumidor, resumoDeConsumidor, type PesquisaConsumidorEcra } from '@/modulos/campo/consumidor-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pesquisas do consumidor (réplica do app Campo): só leitura; a validação e os dados fixos são do servidor. */
export function PaginaPesquisasConsumidor() {
  const carga = useCarregar(() => recursos.listar('pesquisas_consumidor', { por_pagina: 200 }), []) as Carga<{ itens: PesquisaConsumidorEcra[]; total?: number }>;
  const registos = ordenarPesquisasConsumidor(carga.dados?.itens ?? []);
  const r = resumoDeConsumidor(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Pesquisas do consumidor" descricao="O que os consumidores responderam nas ações." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pesquisas" texto="As pesquisas feitas aos consumidores aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.total} pesquisa(s){r.idadeMedia !== null ? ` · idade média ${r.idadeMedia}` : ''}</h2>
          <p className="text-muted-foreground mb-2 text-xs">{r.porAcao.map((a) => `${a.acao}: ${a.total}`).join(' · ')}</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.consumidor_nome || 'Consumidor'}{p.consumidor_idade ? `, ${p.consumidor_idade} anos` : ''}</p>
                <p className="text-muted-foreground text-xs">{p.data ?? 'sem data'} · {p.acao_nome ?? 'Sem ação'} · {p.loja ?? 'sem loja'} · {p.colaborador_nome ?? 'sem promotora'} · {contarRespostas(p.respostas_json)} resposta(s)</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
