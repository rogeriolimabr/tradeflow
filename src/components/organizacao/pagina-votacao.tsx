'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { formatarNumero } from '@/nucleo/texto';
import { useSessao } from '@/components/app/sessao';
import { candidatosParaVotar, jaVotouNoEcra, podeVotarNoEcra, type ParticipacaoEcra } from '@/modulos/organizacao/votacao-ecra';

type Pagina<T> = { itens: T[]; total?: number };
type Campanha = { id: string; nome: string; premio_texto?: string | null; ativa: boolean };
type Voto = { id: string; participacao_id: string; votante_id?: string | null };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type ErroDeApi = Error & { erros?: Record<string, string> };

const COR: Record<string, 'azul' | 'amarelo' | 'verde' | 'cinza'> = { RECEBIDA: 'azul', FINALISTA: 'amarelo', VENCEDOR: 'verde' };

/**
 * Votação dos vídeos de uma campanha (réplica de campanhasVotar). As regras (check-in na semana, um voto por pessoa,
 * campanha da sua empresa) são do servidor; o ecrã mostra a mensagem que ele devolver.
 */
export function PaginaVotacao() {
  const campanhas = useCarregar(() => recursos.listar('campanhas_gamificacao', { tipo: 'VIDEO_DICA_OURO', ativa: 1, por_pagina: 100 }), []) as Carga<Pagina<Campanha>>;
  const [escolhida, setEscolhida] = useState('');
  const [aVotar, setAVotar] = useState('');
  const itens = campanhas.dados?.itens ?? [];
  const campanha = itens.find((c) => c.id === escolhida) ?? itens[0];
  const campanhaId = campanha?.id ?? '';
  const partes = useCarregar(() => (campanhaId ? recursos.listar('participacoes_campanha', { campanha_id: campanhaId, por_pagina: 100 }) : Promise.resolve(null)), [campanhaId]) as Carga<Pagina<ParticipacaoEcra> | null>;
  const votos = useCarregar(() => (campanhaId ? recursos.listar('votos_campanha', { campanha_id: campanhaId, por_pagina: 100 }) : Promise.resolve(null)), [campanhaId]) as Carga<Pagina<Voto> | null>;
  const candidatos = candidatosParaVotar(partes.dados?.itens ?? []);
  const { usuario } = useSessao() as { usuario: { id?: string } | null };
  const jaVotou = jaVotouNoEcra(votos.dados?.itens ?? [], usuario?.id);

  async function votar(participacaoId: string) {
    setAVotar(participacaoId);
    try {
      await recursos.criar('votos_campanha', { campanha_id: campanhaId, participacao_id: participacaoId });
      toast.success('Voto registado.');
      partes.recarregar();
      votos.recarregar();
    } catch (e) {
      const er = e as ErroDeApi;
      toast.error(er.erros?.campanha_id ?? er.erros?.participacao_id ?? er.message ?? 'Não foi possível votar.');
    } finally { setAVotar(''); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="Votação dos vídeos" descricao="Vote no melhor vídeo da campanha. Um voto por campanha e só com check-in nesta semana." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={campanhas.dados?.total} carregados={campanhas.dados?.itens?.length} />
      <AvisoListaParcial total={partes.dados?.total} carregados={partes.dados?.itens?.length} />
      <AvisoListaParcial total={votos.dados?.total} carregados={votos.dados?.itens?.length} />
      {campanhas.erro && <ErroCarga erro={campanhas.erro} aoTentar={campanhas.recarregar} />}
      {campanhas.carregando && !campanhas.dados && <Carregando />}
      {campanhas.dados && !itens.length && <EstadoVazio titulo="Sem votações abertas" texto="Quando houver uma campanha de vídeo ativa, os vídeos aparecem aqui." acao={null} />}
      {itens.length > 0 && (
        <div className="mb-4">
          <label htmlFor="campanha-votacao" className="text-muted-foreground mb-1 block text-xs">Campanha</label>
          <select id="campanha-votacao" className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm" value={campanhaId} onChange={(e) => setEscolhida(e.target.value)}>
            {itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          {campanha?.premio_texto && <p className="text-muted-foreground mt-1 text-xs">Prémio: {campanha.premio_texto}</p>}
          {jaVotou && <p className="mt-2 text-sm">Já votou nesta campanha.</p>}
        </div>
      )}
      {partes.erro && <ErroCarga erro={partes.erro} aoTentar={partes.recarregar} />}
      {partes.carregando && !partes.dados && campanhaId && <Carregando />}
      {partes.dados && !candidatos.length && <EstadoVazio titulo="Ainda sem vídeos" texto="Ainda ninguém se candidatou a esta campanha." acao={null} />}
      {candidatos.length > 0 && (
        <ul className="grid gap-2">
          {candidatos.map((p) => (
            <li key={p.id} className="bg-card flex items-center gap-3 rounded-xl border p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.colaborador_nome || 'Colaborador'}</p>
                <Badge variant={COR[p.status] ?? 'cinza'} className="">{p.status === 'VENCEDOR' ? 'Vencedor' : p.status === 'FINALISTA' ? 'Finalista' : 'Recebida'}</Badge>
              </div>
              <p className="text-lg font-semibold tabular-nums">{formatarNumero(p.votos)}<span className="text-muted-foreground ml-1 text-xs font-normal">votos</span></p>
              <Button variant="default" className="" size="sm" disabled={!podeVotarNoEcra(campanha?.ativa !== false, jaVotou) || aVotar !== ''} onClick={() => void votar(p.id)}>Votar</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
