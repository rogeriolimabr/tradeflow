'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPessoasGestao, resumoDePessoasGestao, ROTULO_ESTADO_PESSOA_GESTAO, ROTULO_FUNCAO_GESTAO, type PessoaGestaoEcra } from '@/modulos/campo/pessoas-gestao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pessoas da gestão (réplica de PessoaGestao): só leitura; pendentes primeiro. */
export function PaginaPessoasGestaoCampo() {
  const carga = useCarregar(() => recursos.listar('pessoas_gestao', { por_pagina: 200 }), []) as Carga<{ itens: PessoaGestaoEcra[]; total?: number }>;
  const registos = ordenarPessoasGestao(carga.dados?.itens ?? []);
  const r = resumoDePessoasGestao(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Pessoas da gestão" descricao="Quem pode entrar nos links de gestão, com função e estado; só a gestão altera." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pessoas" texto="As pessoas da gestão aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.pendentes} pendente(s) · {r.ativas} ativa(s) · {r.inativas} inativa(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.nome || 'Sem nome'} · {ROTULO_FUNCAO_GESTAO[p.funcao ?? ''] ?? p.funcao ?? '—'} · {ROTULO_ESTADO_PESSOA_GESTAO[p.status ?? ''] ?? p.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{p.email || '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
