'use client';

import { Badge } from '@/components/ui/badge';
import { useSessao } from '@/components/app/sessao';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { avisosParaMostrar, corDoAviso, publicoDaFuncao, type AvisoEcra } from '@/modulos/campo/avisos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Avisos do campo (réplica de AvisoCampo): só leitura; o servidor decide quem cria. Ativos, no período e do público de quem lê. */
export function PaginaAvisos() {
  const { usuario } = useSessao();
  const lista = useCarregar(() => recursos.listar('avisos_campo', { por_pagina: 100 }), []) as Carga<{ itens: AvisoEcra[]; total?: number }>;
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Luanda' });
  const avisos = avisosParaMostrar(lista.dados?.itens ?? [], hoje, publicoDaFuncao((usuario as { papel?: string } | null)?.papel));

  return (
    <div>
      <CabecalhoPagina titulo="Avisos do campo" descricao="Comunicados da gestão e da supervisão." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && !avisos.length && <EstadoVazio titulo="Sem avisos" texto="Os avisos ativos aparecem aqui." acao={null} />}
      <ul className="grid gap-2">
        {avisos.map((a) => (
          <li key={a.id} className="bg-card rounded-xl border p-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">{a.fixado ? '📌 ' : ''}{a.titulo}</p>
              <Badge variant={corDoAviso(a.tipo)} className="">{a.tipo}</Badge>
            </div>
            <p className="text-sm whitespace-pre-line">{a.mensagem}</p>
            {a.criado_por_nome && <p className="text-muted-foreground mt-1 text-xs">{a.criado_por_nome}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
