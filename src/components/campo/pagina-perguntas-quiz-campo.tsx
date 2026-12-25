'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { contarOpcoesQuiz, ordenarPerguntasQuiz, resumoDePerguntasQuiz, type PerguntaQuizEcra } from '@/modulos/campo/perguntas-quiz-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Perguntas dos quizzes (réplica de PerguntaQuizCampo): só leitura; a resposta correta nunca se mostra. */
export function PaginaPerguntasQuizCampo() {
  const carga = useCarregar(() => recursos.listar('perguntas_quiz_campo', { por_pagina: 200 }), []) as Carga<{ itens: PerguntaQuizEcra[]; total?: number }>;
  const registos = ordenarPerguntasQuiz(carga.dados?.itens ?? []);
  const r = resumoDePerguntasQuiz(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Perguntas dos quizzes" descricao="Perguntas de escolha múltipla de cada treinamento; só a gestão as vê e grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem perguntas" texto="As perguntas dos quizzes aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.inativas} inativa(s) · {r.treinamentos} treinamento(s) com quiz</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.enunciado || 'Pergunta sem texto'}{p.ativa === false ? ' · inativa' : ''}</p>
                <p className="text-muted-foreground text-xs">Pergunta {p.ordem ?? 1} · {contarOpcoesQuiz(p.opcoes_json)} opções · versão {p.versao_quiz ?? 1}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
