'use client';

import { useSessao } from '@/components/app/sessao';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarMensagens, previaDaMensagem, resumoDeMensagens, type MensagemEcra } from '@/modulos/campo/mensagens-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Mensagens entre supervisor e promotoras (réplica do app Campo): só leitura; o servidor só devolve as de quem envia ou recebe. */
export function PaginaMensagensCampo() {
  const { usuario } = useSessao();
  const carga = useCarregar(() => recursos.listar('mensagens_supervisor_campo', { por_pagina: 100 }), []) as Carga<{ itens: MensagemEcra[]; total?: number }>;
  const mensagens = ordenarMensagens(carga.dados?.itens ?? []);
  const r = resumoDeMensagens(mensagens, (usuario as { id?: string } | null)?.id);

  return (
    <div>
      <CabecalhoPagina titulo="Mensagens do campo" descricao="Mensagens do supervisor e das promotoras por ação." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !mensagens.length && <EstadoVazio titulo="Sem mensagens" texto="As mensagens enviadas ou recebidas por si aparecem aqui." acao={null} />}
      {mensagens.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.total} mensagem(ns) · {r.porLer} por ler</h2>
          <ul className="grid gap-2">
            {mensagens.map((m) => (
              <li key={m.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{m.de_nome ?? '—'} → {m.para_nome ?? '—'}{m.acao_nome ? ` · ${m.acao_nome}` : ''}</p>
                <p className="text-sm">{previaDaMensagem(m.texto)}</p>
                <p className="text-muted-foreground text-xs">{(m.criado_em ?? '').slice(0, 10) || '—'} · {m.lida_em ? 'lida' : 'por ler'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
