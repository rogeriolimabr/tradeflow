'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarTentativasCafe, resumoDeTentativasCafe, type TentativaCafeEcra } from '@/modulos/campo/quiz-cafe-angola-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Tentativas do quiz Café Angola (réplica de TentativaQuizCafeAngola): só leitura; reprovadas primeiro. A correção e a nota vêm do servidor. */
export function PaginaTentativasCafeCampo() {
  const carga = useCarregar(() => recursos.listar('tentativas_quiz_cafe_angola', { por_pagina: 200 }), []) as Carga<{ itens: TentativaCafeEcra[]; total?: number }>;
  const registos = ordenarTentativasCafe(carga.dados?.itens ?? []);
  const r = resumoDeTentativasCafe(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Tentativas do quiz Café Angola" descricao="Resultados do quiz de Café Angola; aprovação a partir de 70 %." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem tentativas" texto="As tentativas do quiz Café Angola aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} tentativa(s) · {r.aprovadas} aprovada(s) · {r.reprovadas} reprovada(s) · nota média {r.notaMedia} % · {r.pontos} ponto(s)</p>
          <ul className="grid gap-2">
            {registos.map((t) => (
              <li key={t.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{t.pessoa_nome || 'Pessoa sem nome'} · {t.aprovado === 'SIM' ? 'Aprovado' : 'Reprovado'}</p>
                <p className="text-muted-foreground text-xs">{t.acertos ?? 0}/{t.total ?? 0} certas · {t.score ?? 0} % · tentativa {t.tentativa ?? 1} · {t.dia ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
