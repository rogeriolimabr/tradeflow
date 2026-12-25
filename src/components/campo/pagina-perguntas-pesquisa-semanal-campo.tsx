'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPerguntasSemanais, resumoDePerguntasSemanais, type PerguntaSemanalEcra } from '@/modulos/campo/perguntas-pesquisa-semanal-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Perguntas da pesquisa semanal (réplica de PerguntaPesquisaSemanal): só leitura; as da rotação primeiro. */
export function PaginaPerguntasPesquisaSemanalCampo() {
  const carga = useCarregar(() => recursos.listar('perguntas_pesquisa_semanal', { por_pagina: 200 }), []) as Carga<{ itens: PerguntaSemanalEcra[]; total?: number }>;
  const registos = ordenarPerguntasSemanais(carga.dados?.itens ?? []);
  const r = resumoDePerguntasSemanais(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Perguntas da pesquisa semanal" descricao="Perguntas de cada pesquisa semanal, por semana, bloco e função." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem perguntas" texto="As perguntas das pesquisas semanais aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.naRotacao} na rotação · {r.historico} no histórico</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.enunciado || 'Pergunta sem texto'}</p>
                <p className="text-muted-foreground text-xs">{p.semana ?? 'Sem semana'} · bloco {p.bloco ?? '—'} · {p.funcao_alvo ?? '—'} · {p.tipo ?? '—'}{p.tema ? ` · ${p.tema}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
