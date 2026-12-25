'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { contarOpcoesCowbell, ordenarPerguntasCowbell, resumoDePerguntasCowbell, type PerguntaCowbellEcra } from '@/modulos/campo/perguntas-quiz-cowbell-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Perguntas do quiz Cowbell (réplica de PerguntaQuizCowbell): só leitura; a resposta correta nunca se mostra. */
export function PaginaPerguntasCowbellCampo() {
  const carga = useCarregar(() => recursos.listar('perguntas_quiz_cowbell', { por_pagina: 200 }), []) as Carga<{ itens: PerguntaCowbellEcra[]; total?: number }>;
  const registos = ordenarPerguntasCowbell(carga.dados?.itens ?? []);
  const r = resumoDePerguntasCowbell(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Perguntas do quiz Cowbell" descricao="Perguntas de produtos Cowbell, em lotes de 5; só a gestão as vê e grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem perguntas" texto="As perguntas do quiz Cowbell aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.inativas} inativa(s) · {r.lotes} lote(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.enunciado || 'Pergunta sem texto'}{p.ativa === false ? ' · inativa' : ''}</p>
                <p className="text-muted-foreground text-xs">{p.produto || 'Sem produto'} · lote {p.lote_id ?? '—'} · pergunta {p.ordem ?? '—'} · {contarOpcoesCowbell(p.opcoes_json)} opções</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
