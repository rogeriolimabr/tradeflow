'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarExposicoesGuia, ROTULO_ORIGEM_EXPOSICAO, totalPorItemGuia, type ExposicaoGuiaEcra } from '@/modulos/campo/exposicoes-guia-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Exposições de guias e treinamentos (réplica de ExposicaoGuiaCampo): só leitura; o limite semanal é aplicado no servidor. */
export function PaginaExposicoesGuiaCampo() {
  const carga = useCarregar(() => recursos.listar('exposicoes_guia_campo', { por_pagina: 200 }), []) as Carga<{ itens: ExposicaoGuiaEcra[]; total?: number }>;
  const registos = ordenarExposicoesGuia(carga.dados?.itens ?? []);
  const totais = totalPorItemGuia(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Exposições de guias" descricao="Quantas vezes cada guia ou treinamento foi mostrado; só as automáticas contam para o limite de 2 por semana." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem exposições" texto="As exposições registadas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <ul className="grid gap-2">
            {totais.map((t) => (
              <li key={t.item_id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{t.titulo}</p>
                <p className="text-muted-foreground text-xs">{t.total} exposição(ões) · {t.automaticas} automática(s)</p>
              </li>
            ))}
          </ul>
          <ul className="grid gap-2">
            {registos.slice(0, 50).map((e) => (
              <li key={e.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm">{e.item_titulo || e.item_id} · {ROTULO_ORIGEM_EXPOSICAO[e.origem ?? ''] ?? e.origem ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{e.data_hora ?? '—'}{e.semana_iso ? ` · semana de ${e.semana_iso}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
