'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { organizacao, recursos } from '@/lib/api';
import { useSessao } from '@/components/app/sessao';
import { corpoCandidatura, postsParaCandidatar, type ParticipacaoPost, type PostCandidato } from '@/modulos/organizacao/candidatura-ecra';

type Pagina<T> = { itens: T[]; total?: number };
type Campanha = { id: string; nome: string; tag?: string | null; premio_texto?: string | null };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type ErroDeApi = Error & { erros?: Record<string, string> };

/**
 * Candidatura dos meus vídeos a uma campanha (réplica de campanhasCandidatarVideo). As travas (ponto e visita do dia,
 * uma por semana, uma por vídeo) são do servidor; o ecrã mostra a mensagem que ele devolver.
 */
export function PaginaCandidatura() {
  const campanhas = useCarregar(() => recursos.listar('campanhas_gamificacao', { tipo: 'VIDEO_DICA_OURO', ativa: 1, por_pagina: 100 }), []) as Carga<Pagina<Campanha>>;
  const [escolhida, setEscolhida] = useState('');
  const [aEnviar, setAEnviar] = useState('');
  const itens = campanhas.dados?.itens ?? [];
  const campanha = itens.find((c) => c.id === escolhida) ?? itens[0];
  const campanhaId = campanha?.id ?? '';
  const posts = useCarregar(() => recursos.listar('posts_rede_social', { por_pagina: 100 }), []) as Carga<Pagina<PostCandidato>>;
  const partes = useCarregar(() => (campanhaId ? recursos.listar('participacoes_campanha', { campanha_id: campanhaId, por_pagina: 100 }) : Promise.resolve(null)), [campanhaId]) as Carga<Pagina<ParticipacaoPost> | null>;
  const { usuario } = useSessao() as { usuario: { id?: string } | null };
  const candidatos = postsParaCandidatar(posts.dados?.itens ?? [], usuario?.id, campanha?.tag, partes.dados?.itens ?? []);

  async function candidatar(postId: string) {
    const corpo = corpoCandidatura(postId, campanhaId);
    if (!corpo) return;
    setAEnviar(postId);
    try {
      await organizacao.candidatarVideo(corpo);
      toast.success('Candidatura enviada.');
      partes.recarregar();
    } catch (e) {
      const er = e as ErroDeApi;
      toast.error(er.erros?.post_id ?? er.erros?.campanha_id ?? er.message ?? 'Não foi possível candidatar.');
    } finally { setAEnviar(''); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="Candidatar vídeo" descricao="Escolha um dos seus vídeos da rede social para concorrer. Exige ponto batido e visita concluída hoje, e só uma candidatura por semana." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={campanhas.dados?.total} carregados={campanhas.dados?.itens?.length} />
      <AvisoListaParcial total={posts.dados?.total} carregados={posts.dados?.itens?.length} />
      <AvisoListaParcial total={partes.dados?.total} carregados={partes.dados?.itens?.length} />
      {campanhas.erro && <ErroCarga erro={campanhas.erro} aoTentar={campanhas.recarregar} />}
      {campanhas.carregando && !campanhas.dados && <Carregando />}
      {campanhas.dados && !itens.length && <EstadoVazio titulo="Sem campanhas abertas" texto="Quando houver uma campanha de vídeo ativa, pode candidatar aqui o seu vídeo." acao={null} />}
      {itens.length > 0 && (
        <div className="mb-4">
          <label htmlFor="campanha-candidatura" className="text-muted-foreground mb-1 block text-xs">Campanha</label>
          <select id="campanha-candidatura" className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm" value={campanhaId} onChange={(e) => setEscolhida(e.target.value)}>
            {itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          {campanha?.tag && <p className="text-muted-foreground mt-1 text-xs">O vídeo tem de incluir a tag {campanha.tag}.</p>}
          {campanha?.premio_texto && <p className="text-muted-foreground mt-1 text-xs">Prémio: {campanha.premio_texto}</p>}
        </div>
      )}
      {posts.erro && <ErroCarga erro={posts.erro} aoTentar={posts.recarregar} />}
      {(posts.carregando && !posts.dados) && campanhaId && <Carregando />}
      {posts.dados && campanhaId && !candidatos.length && <EstadoVazio titulo="Sem vídeos para candidatar" texto="Publique um vídeo na rede social com a tag da campanha." acao={null} />}
      {candidatos.length > 0 && (
        <ul className="grid gap-2">
          {candidatos.map((p) => (
            <li key={p.id} className="bg-card flex items-center gap-3 rounded-xl border p-3">
              <p className="min-w-0 flex-1 truncate text-sm">{p.texto || p.link_externo || 'Vídeo'}</p>
              <Button variant="default" className="" size="sm" disabled={aEnviar !== ''} onClick={() => void candidatar(p.id)}>Candidatar</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
