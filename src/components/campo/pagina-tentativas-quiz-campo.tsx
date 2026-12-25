'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarTentativasQuiz, resumoDeTentativasQuiz, type TentativaQuizEcra } from '@/modulos/campo/tentativas-quiz-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Tentativas de quiz (réplica de TentativaQuizCampo): só leitura; reprovadas primeiro. A correção e a nota vêm do servidor. */
export function PaginaTentativasQuizCampo() {
  const carga = useCarregar(() => recursos.listar('tentativas_quiz_campo', { por_pagina: 200 }), []) as Carga<{ itens: TentativaQuizEcra[]; total?: number }>;
  const registos = ordenarTentativasQuiz(carga.dados?.itens ?? []);
  const r = resumoDeTentativasQuiz(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Tentativas de quiz" descricao="Resultados dos quizzes dos treinamentos; aprovação a partir de 70 %." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem tentativas" texto="As tentativas de quiz aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} tentativa(s) · {r.aprovadas} aprovada(s) · {r.reprovadas} reprovada(s) · nota média {r.notaMedia} %</p>
          <ul className="grid gap-2">
            {registos.map((t) => (
              <li key={t.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{t.pessoa_nome || 'Pessoa sem nome'} · {t.treinamento_titulo || 'Treinamento'} · {t.aprovado === 'SIM' ? 'Aprovado' : 'Reprovado'}</p>
                <p className="text-muted-foreground text-xs">{t.acertos ?? 0}/{t.total ?? 0} certas · {t.score ?? 0} % · tentativa {t.tentativa ?? 1} · {t.dia ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
