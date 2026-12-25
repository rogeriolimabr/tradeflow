'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { formatarNumero } from '@/nucleo/texto';
import { acoesParticipacao, alteracoesFinalistas, motivoDesclassificacao, participacoesGestao, type ParticipacaoGestao } from '@/modulos/organizacao/finalistas-ecra';

type Pagina<T> = { itens: T[]; total?: number };
type Campanha = { id: string; nome: string; tipo: string };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type ErroDeApi = Error & { erros?: Record<string, string> };

const COR: Record<string, 'azul' | 'amarelo' | 'verde' | 'cinza'> = { RECEBIDA: 'azul', FINALISTA: 'amarelo', VENCEDOR: 'verde', DESCLASSIFICADA: 'cinza' };
const ROTULO: Record<string, string> = { RECEBIDA: 'Recebida', FINALISTA: 'Finalista', VENCEDOR: 'Vencedor', DESCLASSIFICADA: 'Desclassificada' };

/**
 * Gestão dos vídeos de uma campanha: definir finalistas (3 mais votadas), confirmar vencedor, desclassificar com motivo e
 * marcar o prémio entregue. As transições são validadas pelo servidor; o ecrã mostra o erro que ele devolver.
 */
export function PaginaFinalistas() {
  const campanhas = useCarregar(() => recursos.listar('campanhas_gamificacao', { tipo: 'VIDEO_DICA_OURO', por_pagina: 100 }), []) as Carga<Pagina<Campanha>>;
  const [escolhida, setEscolhida] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const itens = campanhas.dados?.itens ?? [];
  const campanha = itens.find((c) => c.id === escolhida) ?? itens[0];
  const campanhaId = campanha?.id ?? '';
  const partes = useCarregar(() => (campanhaId ? recursos.listar('participacoes_campanha', { campanha_id: campanhaId, por_pagina: 100 }) : Promise.resolve(null)), [campanhaId]) as Carga<Pagina<ParticipacaoGestao> | null>;
  const lista = participacoesGestao(partes.dados?.itens ?? []);

  // tipo-unknown: o resultado da chamada à API não é usado
  async function executar(f: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    try { await f(); toast.success(ok); partes.recarregar(); }
    catch (e) { const er = e as ErroDeApi; toast.error(er.erros?.status ?? er.erros?.desclassificado_motivo ?? er.erros?.premio_entregue ?? er.message ?? 'Não foi possível guardar.'); }
    finally { setOcupado(false); }
  }

  function definirFinalistas() {
    const plano = alteracoesFinalistas(campanha?.tipo ?? '', lista);
    if (plano.erro) { toast.error(plano.erro); return; }
    if (!plano.alteracoes.length) { toast.message('Os finalistas já estão definidos.'); return; }
    // Rebaixar primeiro (FINALISTA → RECEBIDA) e só depois promover, para a ordem não importar ao servidor.
    const ordenadas = [...plano.alteracoes].sort((a, b) => (a.status === 'RECEBIDA' ? -1 : 1) - (b.status === 'RECEBIDA' ? -1 : 1));
    void executar(async () => { for (const a of ordenadas) await recursos.atualizar('participacoes_campanha', a.id, { status: a.status }); }, 'Finalistas definidos.');
  }

  function mudar(p: ParticipacaoGestao, status: string) {
    void executar(() => recursos.atualizar('participacoes_campanha', p.id, { status }), 'Estado atualizado.');
  }

  function desclassificar(p: ParticipacaoGestao) {
    const m = motivoDesclassificacao(motivos[p.id] ?? '');
    if (!m.ok) { toast.error(m.erro); return; }
    void executar(() => recursos.atualizar('participacoes_campanha', p.id, { status: 'DESCLASSIFICADA', desclassificado_motivo: m.motivo }), 'Vídeo desclassificado.');
  }

  return (
    <div>
      <CabecalhoPagina titulo="Finalistas e vencedor" descricao="Defina as 3 finalistas mais votadas, confirme o vencedor e marque o prémio entregue." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={campanhas.dados?.total} carregados={campanhas.dados?.itens?.length} />
      <AvisoListaParcial total={partes.dados?.total} carregados={partes.dados?.itens?.length} />
      {campanhas.erro && <ErroCarga erro={campanhas.erro} aoTentar={campanhas.recarregar} />}
      {campanhas.carregando && !campanhas.dados && <Carregando />}
      {campanhas.dados && !itens.length && <EstadoVazio titulo="Sem campanhas de vídeo" texto="Crie uma campanha de vídeo para gerir as candidaturas aqui." acao={null} />}
      {itens.length > 0 && (
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="campanha-finalistas" className="text-muted-foreground mb-1 block text-xs">Campanha</label>
            <select id="campanha-finalistas" className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm" value={campanhaId} onChange={(e) => setEscolhida(e.target.value)}>
              {itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
          <Button variant="default" className="" size="sm" disabled={ocupado || !lista.length} onClick={definirFinalistas}>Definir finalistas</Button>
        </div>
      )}
      {partes.erro && <ErroCarga erro={partes.erro} aoTentar={partes.recarregar} />}
      {partes.carregando && !partes.dados && campanhaId && <Carregando />}
      {partes.dados && !lista.length && <EstadoVazio titulo="Ainda sem candidaturas" texto="Ainda ninguém se candidatou a esta campanha." acao={null} />}
      {lista.length > 0 && (
        <ul className="grid gap-2">
          {lista.map((p) => {
            const acoes = acoesParticipacao(p.status, Boolean(p.premio_entregue));
            return (
              <li key={p.id} className="bg-card grid gap-2 rounded-xl border p-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.colaborador_nome || 'Colaborador'}</p>
                    <Badge variant={COR[p.status] ?? 'cinza'} className="">{ROTULO[p.status] ?? p.status}</Badge>
                    {p.premio_entregue && <span className="text-muted-foreground ml-2 text-xs">Prémio entregue</span>}
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{formatarNumero(p.votos)}<span className="text-muted-foreground ml-1 text-xs font-normal">votos</span></p>
                </div>
                {acoes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {acoes.includes('finalista') && <Button variant="outline" className="" size="sm" disabled={ocupado} onClick={() => mudar(p, 'FINALISTA')}>Finalista</Button>}
                    {acoes.includes('recebida') && <Button variant="outline" className="" size="sm" disabled={ocupado} onClick={() => mudar(p, 'RECEBIDA')}>Voltar a recebida</Button>}
                    {acoes.includes('vencedor') && <Button variant="default" className="" size="sm" disabled={ocupado} onClick={() => mudar(p, 'VENCEDOR')}>Confirmar vencedor</Button>}
                    {acoes.includes('premio') && <Button variant="default" className="" size="sm" disabled={ocupado} onClick={() => void executar(() => recursos.atualizar('participacoes_campanha', p.id, { premio_entregue: true }), 'Prémio marcado como entregue.')}>Prémio entregue</Button>}
                    {acoes.includes('desclassificar') && (
                      <>
                        <Input type="text" aria-label="Motivo da desclassificação" placeholder="Motivo" className="h-8 w-44" value={motivos[p.id] ?? ''} onChange={(e: { target: { value: string } }) => setMotivos((m) => ({ ...m, [p.id]: e.target.value }))} />
                        <Button variant="outline" className="" size="sm" disabled={ocupado} onClick={() => desclassificar(p)}>Desclassificar</Button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
