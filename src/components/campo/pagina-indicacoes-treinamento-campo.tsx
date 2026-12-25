'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarIndicacoes, resumoDeIndicacoes, type IndicacaoTreinamentoEcra } from '@/modulos/campo/indicacoes-treinamento-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Indicações de treinamento (réplica de IndicacaoTreinamentoCampo): só leitura; por ver primeiro. */
export function PaginaIndicacoesTreinamentoCampo() {
  const carga = useCarregar(() => recursos.listar('indicacoes_treinamento_campo', { por_pagina: 200 }), []) as Carga<{ itens: IndicacaoTreinamentoEcra[]; total?: number }>;
  const registos = ordenarIndicacoes(carga.dados?.itens ?? []);
  const r = resumoDeIndicacoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Indicações de treinamento" descricao="Treinamentos indicados a colegas, com o motivo e se já foram vistos." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem indicações" texto="As indicações de treinamento aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} indicação(ões) · {r.porVer} por ver · {r.vistas} vista(s)</p>
          <ul className="grid gap-2">
            {registos.map((i) => (
              <li key={i.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{i.treinamento_titulo || 'Treinamento'} · {i.visto === true ? 'Visto' : 'Por ver'}</p>
                <p className="text-muted-foreground text-xs">Indicado por {i.indicado_por_nome || '—'} a {i.email || '—'}{i.motivo ? ` · ${i.motivo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
