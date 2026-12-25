'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { useSessao } from '@/components/app/sessao';
import { recursos } from '@/lib/api';
import { comentariosPorPost, feedVisivel, pessoasSugeridas, resumoAmizades, storiesAtivos, type AmizadeEcra, type ComentarioEcra, type PessoaEcra, type PostEcra, type StoryEcra } from '@/modulos/organizacao/rede-social-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

/**
 * Rede social interna (réplica de RedeSocial.jsx, só leitura): stories ativos (24 h) e feed com curtidas e comentários.
 * O servidor decide o que cada pessoa vê; publicar, curtir e comentar fazem-se nas fichas do recurso.
 */
export function PaginaRedeSocial() {
  const posts = useCarregar(() => recursos.listar('posts_rede_social', { por_pagina: 100 }), []) as Carga<Lista<PostEcra>>;
  const stories = useCarregar(() => recursos.listar('stories_rede_social', { por_pagina: 100 }), []) as Carga<Lista<StoryEcra>>;
  const comentarios = useCarregar(() => recursos.listar('comentarios_rede_social', { por_pagina: 200 }), []) as Carga<Lista<ComentarioEcra>>;
  const { usuario } = useSessao();
  const amizades = useCarregar(() => recursos.listar('amizades_rede_social', { por_pagina: 200 }), []) as Carga<Lista<AmizadeEcra>>;
  const pessoas = useCarregar(() => recursos.listar('usuarios', { por_pagina: 200 }), []) as Carga<Lista<PessoaEcra>>;
  const [termo, setTermo] = useState('');
  const euId = String((usuario as { id?: string } | null)?.id ?? '');
  const resumo = resumoAmizades(amizades.dados?.itens ?? [], euId);
  // sem permissão para listar utilizadores, a lista de sugestões fica vazia (não é erro do ecrã)
  const sugeridas = pessoasSugeridas(pessoas.dados?.itens ?? [], amizades.dados?.itens ?? [], euId, termo, termo.trim() ? 10 : 5);
  const erro = posts.erro ?? stories.erro ?? comentarios.erro;
  const pronto = posts.dados && stories.dados && comentarios.dados;
  const feed = posts.dados ? feedVisivel(posts.dados.itens) : [];
  const ativos = stories.dados ? storiesAtivos(stories.dados.itens, new Date()) : [];
  const nComentarios = comentarios.dados ? comentariosPorPost(comentarios.dados.itens) : new Map<string, number>();

  return (
    <div>
      <CabecalhoPagina titulo="Rede social" descricao="Stories do dia e publicações da equipa." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={posts.dados?.total} carregados={posts.dados?.itens?.length} />
      <AvisoListaParcial total={stories.dados?.total} carregados={stories.dados?.itens?.length} />
      <AvisoListaParcial total={comentarios.dados?.total} carregados={comentarios.dados?.itens?.length} />
      <AvisoListaParcial total={amizades.dados?.total} carregados={amizades.dados?.itens?.length} />
      <AvisoListaParcial total={pessoas.dados?.total} carregados={pessoas.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={() => { posts.recarregar(); stories.recarregar(); comentarios.recarregar(); }} />}
      {!pronto && !erro && <Carregando />}
      {amizades.dados && (resumo.recebidos.length > 0 || resumo.amigos.length > 0 || sugeridas.length > 0 || (pessoas.dados?.itens.length ?? 0) > 0) && (
        <section className="mb-4">
          <h2 className="mb-2 text-sm font-medium">Amigos</h2>
          <Input type="search" value={termo} onChange={(e: { target: { value: string } }) => setTermo(e.target.value)} placeholder="Pesquisar pessoas da equipa" aria-label="Pesquisar pessoas da equipa" className="mb-2" />
          <ul className="grid gap-2">
            {resumo.recebidos.map((a) => (
              <li key={a.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                <Link href={`/r/amizades_rede_social/${a.id}`} className="truncate font-medium underline-offset-2 hover:underline">{a.solicitante_nome ?? '—'}</Link>
                <Badge variant="outline" className="shrink-0">Pedido por responder</Badge>
              </li>
            ))}
            {resumo.amigos.map((a) => (
              <li key={a.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                <Link href={`/r/amizades_rede_social/${a.id}`} className="truncate font-medium underline-offset-2 hover:underline">{a.nome}</Link>
                <Badge variant="outline" className="shrink-0">Amigo</Badge>
              </li>
            ))}
            {termo.trim() && !sugeridas.length && <li className="text-muted-foreground text-sm">Nenhuma pessoa encontrada.</li>}
            {sugeridas.map((p) => (
              <li key={p.id} className="bg-card text-muted-foreground flex items-center justify-between gap-3 rounded-xl border p-3">
                <span className="truncate">{p.nome ?? '—'}</span>
                <Link href="/r/amizades_rede_social/novo" className="shrink-0 text-xs underline-offset-2 hover:underline">Sugestão: pedir amizade</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pronto && !feed.length && !ativos.length && <EstadoVazio titulo="Sem publicações" texto="As publicações e os stories da equipa aparecem aqui." acao={null} />}
      {pronto && ativos.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-2 text-sm font-medium">Stories ({ativos.length})</h2>
          <ul className="grid gap-2">
            {ativos.map((s) => (
              <li key={s.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                <div className="min-w-0">
                  <Link href={`/r/stories_rede_social/${s.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{s.autor_nome ?? '—'}</Link>
                  <p className="text-muted-foreground truncate text-xs">{s.legenda || '—'}</p>
                </div>
                <Badge variant="outline" className="shrink-0">{s.vistas} visualização(ões)</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pronto && feed.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-2 text-sm font-medium">Publicações ({feed.length})</h2>
          <ul className="grid gap-2">
            {feed.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <div className="flex items-center justify-between gap-3">
                  <Link href={`/r/posts_rede_social/${p.id}`} className="truncate font-medium underline-offset-2 hover:underline">{p.autor_nome ?? '—'}</Link>
                  {p.tipo && p.tipo !== 'POST' && <Badge variant="outline" className="shrink-0">{p.tipo}</Badge>}
                </div>
                <p className="mt-1 line-clamp-3 text-sm">{p.texto}</p>
                <p className="text-muted-foreground mt-1 text-xs tabular-nums">{p.curtidas ?? 0} curtida(s) · {nComentarios.get(p.id) ?? 0} comentário(s)</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
