'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { acessoFalhado, ordenarAcessosLink, resumoDeAcessosLink, ROTULO_RESULTADO_ACESSO, type AcessoLinkEcra } from '@/modulos/campo/acessos-link-ecra';
import { ROTULO_TIPO_LINK } from '@/modulos/campo/links-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Log de acessos aos links das ações (réplica de LogAcessoLink): só leitura; falhas primeiro; token, IP e navegador nunca se mostram. */
export function PaginaAcessosLinkCampo() {
  const carga = useCarregar(() => recursos.listar('log_acessos_link', { por_pagina: 200 }), []) as Carga<{ itens: AcessoLinkEcra[]; total?: number }>;
  const registos = ordenarAcessosLink(carga.dados?.itens ?? []);
  const r = resumoDeAcessosLink(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Acessos aos links" descricao="Quem abriu os links das ações e com que resultado; registo do servidor, só a gestão lê." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem acessos" texto="Os acessos aos links das ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} acesso(s) · {r.falhados} recusado(s) · {r.anonimos} anónimo(s)</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.identificador || 'anónimo'} · {ROTULO_RESULTADO_ACESSO[a.resultado ?? ''] ?? 'Sessão aberta'}{acessoFalhado(a) ? ' · recusado' : ''}</p>
                <p className="text-muted-foreground text-xs">{a.acao_nome || 'Ação sem nome'} · {ROTULO_TIPO_LINK[a.tipo ?? ''] ?? a.tipo ?? '—'} · {(a.criado_em ?? '').slice(0, 16).replace('T', ' ') || '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
