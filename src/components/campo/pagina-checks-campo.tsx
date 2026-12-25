'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarChecksDiarios, resumoDeChecksDiarios, semaforoDoScore, type CheckDiarioEcra } from '@/modulos/campo/checks-diarios-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
const ESTADO: Record<string, string> = { CONCLUIDO: 'concluído', PENDENTE: 'pendente', TRANSCRITO: 'transcrito por validar', LOJA_FECHADA: 'loja fechada' };
/** Checks diários: só leitura. */
export function PaginaChecksCampo() {
  const carga = useCarregar(() => recursos.listar('checks_diarios', { por_pagina: 200 }), []) as Carga<{ itens: CheckDiarioEcra[]; total?: number }>;
  const registos = ordenarChecksDiarios(carga.dados?.itens ?? []);
  const r = resumoDeChecksDiarios(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Checks diários" descricao="Ficha de cada visita; por validar primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem checks" texto="Os checks diários aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.concluidos} concluído(s) · {r.porValidar} por validar · {r.lojasFechadas} loja(s) fechada(s) · {r.lojasPerfeitas} perfeita(s) · {r.fotosPendentes} foto(s) pendente(s) · {r.rupturas} ruptura(s){r.scoreMedio !== null ? ` · score médio ${r.scoreMedio}` : ''}</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.loja_nome || 'Loja não indicada'} · {p.data ?? 'sem data'}</p>
                <p className="text-muted-foreground text-xs">{p.colaborador_nome || 'Sem colaborador'} · {ESTADO[p.status_geral ?? ''] ?? p.status_geral ?? 'sem estado'}{p.score_visita !== null && p.score_visita !== undefined ? ` · score ${p.score_visita} (${semaforoDoScore(p.score_visita)})` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
