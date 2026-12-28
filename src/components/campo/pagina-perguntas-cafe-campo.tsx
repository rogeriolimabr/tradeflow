'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPerguntasCafe, resumoDePerguntasCafe, type PerguntaCafeEcra } from '@/modulos/campo/quiz-cafe-angola-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Perguntas do quiz Café Angola (réplica de PerguntaQuizCafeAngola): só leitura; a resposta correta nunca se mostra. */
export function PaginaPerguntasCafeCampo() {
  const carga = useCarregar(() => recursos.listar('perguntas_quiz_cafe_angola', { por_pagina: 200 }), []) as Carga<{ itens: PerguntaCafeEcra[]; total?: number }>;
  const registos = ordenarPerguntasCafe(carga.dados?.itens ?? []);
  const r = resumoDePerguntasCafe(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Perguntas do quiz Café Angola" descricao="Lotes de 10 perguntas de Café Angola (Cafrica); só a gestão as vê e grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem perguntas" texto="As perguntas do quiz Café Angola aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.inativas} inativa(s) · {r.lotes} lote(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.enunciado || 'Pergunta sem texto'}{p.ativa === false ? ' · inativa' : ''}</p>
                <p className="text-muted-foreground text-xs">Lote {p.lote_id ?? '—'} · pergunta {p.ordem ?? 1}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
