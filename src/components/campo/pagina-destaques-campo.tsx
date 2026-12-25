'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarDestaques, ordenarSelos, resumoDeDestaques, resumoDeSelos, ROTULO_ESTADO_SELO, type DestaqueEcra, type SeloEcra } from '@/modulos/campo/destaques-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Destaques do dia e selos de conquista (réplica do app Campo): só leitura; quem destaca e quem decide os selos usa as ações do recurso. */
export function PaginaDestaquesCampo() {
  const dest = useCarregar(() => recursos.listar('destaques_diarios_campo', { por_pagina: 100 }), []) as Carga<{ itens: DestaqueEcra[]; total?: number }>;
  const selosCarga = useCarregar(() => recursos.listar('selos_conquista_campo', { por_pagina: 100 }), []) as Carga<{ itens: SeloEcra[]; total?: number }>;
  const destaques = ordenarDestaques(dest.dados?.itens ?? []);
  const selos = ordenarSelos(selosCarga.dados?.itens ?? []);
  const rd = resumoDeDestaques(destaques);
  const rs = resumoDeSelos(selos);
  const erro = dest.erro ?? selosCarga.erro;

  return (
    <div>
      <CabecalhoPagina titulo="Destaques do campo" descricao="Destaque do dia e selos de conquista." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {erro && <ErroCarga erro={erro} aoTentar={() => { dest.recarregar(); selosCarga.recarregar(); }} />}
      <AvisoListaParcial total={dest.dados?.total} carregados={dest.dados?.itens?.length} />
      <AvisoListaParcial total={selosCarga.dados?.total} carregados={selosCarga.dados?.itens?.length} />
      {(dest.carregando && !dest.dados) && <Carregando />}
      {dest.dados && !destaques.length && !selos.length && <EstadoVazio titulo="Sem destaques" texto="Os destaques e selos visíveis para si aparecem aqui." acao={null} />}
      {destaques.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-1 text-sm font-medium">Destaques do dia · {rd.promotoras} promotora(s) · {rd.lojas} loja(s) · {rd.pontos} ponto(s)</h2>
          <ul className="grid gap-2">
            {destaques.map((d) => (
              <li key={d.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{d.pessoa_nome ?? d.loja_nome ?? '—'} · {d.tipo === 'LOJA' ? 'Loja' : 'Promotora'}</p>
                <p className="text-muted-foreground text-xs">{d.dia ?? '—'}{d.acao_nome ? ` · ${d.acao_nome}` : ''}{d.tipo === 'PROMOTORA' ? ` · ${d.pontos ?? 0} pontos` : ''}{d.motivo ? ` · ${d.motivo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {selos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">Selos · {rs.porDecidir} por decidir · {rs.aprovados} aprovado(s) · {rs.recusados} recusado(s)</h2>
          <ul className="grid gap-2">
            {selos.map((s) => (
              <li key={s.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{s.selo_nome ?? '—'} · {s.referencia_nome ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{s.periodo_key ?? '—'}{s.acao_nome ? ` · ${s.acao_nome}` : ''} · {ROTULO_ESTADO_SELO[s.estado ?? ''] ?? s.estado ?? '—'} · {s.pontos ?? 0} pontos</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
