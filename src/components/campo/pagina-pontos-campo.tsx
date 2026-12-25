'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { horarioDaLigacao, ordenarLigacoes, ordenarPontos, resumoDePontos, type LigacaoPontoEcra, type PontoEcra } from '@/modulos/campo/pontos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pontos de ação (lojas e locais) e as suas ligações às ações (réplica do app Campo): só leitura; o servidor valida e escolhe o que se vê. */
export function PaginaPontosCampo() {
  const pontosCarga = useCarregar(() => recursos.listar('pontos_acao', { por_pagina: 200 }), []) as Carga<{ itens: PontoEcra[]; total?: number }>;
  const ligacoesCarga = useCarregar(() => recursos.listar('acao_pontos', { por_pagina: 200 }), []) as Carga<{ itens: LigacaoPontoEcra[]; total?: number }>;
  const pontos = ordenarPontos(pontosCarga.dados?.itens ?? []);
  const ligacoes = ordenarLigacoes(ligacoesCarga.dados?.itens ?? []);
  const r = resumoDePontos(pontos);
  const erro = pontosCarga.erro ?? ligacoesCarga.erro;

  return (
    <div>
      <CabecalhoPagina titulo="Pontos de ação" descricao="Lojas e locais onde as ações acontecem, e a que ações estão ligados." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {erro && <ErroCarga erro={erro} aoTentar={() => { pontosCarga.recarregar(); ligacoesCarga.recarregar(); }} />}
      <AvisoListaParcial total={pontosCarga.dados?.total} carregados={pontosCarga.dados?.itens?.length} />
      <AvisoListaParcial total={ligacoesCarga.dados?.total} carregados={ligacoesCarga.dados?.itens?.length} />
      {pontosCarga.carregando && !pontosCarga.dados && <Carregando />}
      {pontosCarga.dados && !pontos.length && <EstadoVazio titulo="Sem pontos" texto="Os pontos de ação aparecem aqui quando forem criados." acao={null} />}
      {pontos.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-1 text-sm font-medium">{r.ativos} ativo(s) · {r.inativos} inativo(s) · {r.semGps} sem GPS confirmado</h2>
          <ul className="grid gap-2">
            {pontos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.nome}{p.codigo ? ` · ${p.codigo}` : ''}</p>
                <p className="text-muted-foreground text-xs">{p.cidade || '—'} · {p.status === 'ATIVO' ? 'ativo' : 'inativo'} · {p.gps_confirmado ? 'GPS confirmado' : 'GPS por confirmar'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ligacoes.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">Ligações às ações</h2>
          <ul className="grid gap-2">
            {ligacoes.map((l) => (
              <li key={l.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{l.ponto_nome ?? '—'}{l.promotora_nome ? ` · ${l.promotora_nome}` : ''}</p>
                <p className="text-muted-foreground text-xs">{l.status.toLowerCase()} · {horarioDaLigacao(l)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
