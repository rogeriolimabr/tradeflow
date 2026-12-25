'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarLinks, resumoDeLinks, ROTULO_TIPO_LINK, type LinkAcaoEcra } from '@/modulos/campo/links-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Links das ações (réplica de LinkAcao): só leitura; ativos primeiro. O token e a revogação ficam no servidor e nunca se mostram aqui. */
export function PaginaLinksCampo() {
  const carga = useCarregar(() => recursos.listar('links_acao', { por_pagina: 200 }), []) as Carga<{ itens: LinkAcaoEcra[]; total?: number }>;
  const registos = ordenarLinks(carga.dados?.itens ?? []);
  const r = resumoDeLinks(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Links das ações" descricao="Links de inscrição, de campo e do cliente; só a gestão gera e revoga." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem links" texto="Os links gerados para as ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativos} ativo(s) · {r.revogados} revogado(s) · {r.acessos} acesso(s)</p>
          <ul className="grid gap-2">
            {registos.map((l) => (
              <li key={l.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{l.acao_nome || 'Ação sem nome'} · {ROTULO_TIPO_LINK[l.tipo ?? ''] ?? l.tipo ?? '—'} · {l.ativo === false ? 'Revogado' : 'Ativo'}</p>
                <p className="text-muted-foreground text-xs">{l.acessos ?? 0} acesso(s) · último {l.ultimo_acesso_em ?? '—'}{l.valido_ate ? ` · válido até ${l.valido_ate}` : ''}{l.ativo === false && l.revogacao_motivo ? ` · ${l.revogacao_motivo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
