'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSessao } from '@/components/app/sessao';
import { pode } from '@/nucleo/permissoes';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { CONDICOES_INSPECAO_ECRA, CONDICOES_RECECAO, acoesRetorno, agruparRetornos, entradaAcaoRetorno, faltaReceber, porLibertar, type AcaoRetorno, type RetornoLinha } from '@/modulos/kubuka/retornos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

const ROTULO_ESTADO: Record<string, string> = { PENDENTE: 'Pendente', RECEBIDA_PARCIAL: 'Recebida em parte', RECEBIDA: 'Recebida' };

/**
 * Retornos de mercadoria (réplica do separador de retornos do Entregas.jsx): receber (quantidade e condição à chegada), inspecionar a
 * mercadoria retida e libertar o conforme inspecionado, pelas ações do recurso `kubuka_retornos`. O servidor valida cada passo
 * (sem dupla receção, quem inspecionou não liberta); o que a pessoa escreve grava-se no retorno antes da ação.
 */
export function PaginaRetornos() {
  const { usuario } = useSessao();
  const retornos = useCarregar(() => recursos.listar('kubuka_retornos', { por_pagina: 200 }), []) as Carga<Lista<RetornoLinha>>;
  const podeEditar = pode(usuario, 'editar', 'kubuka_retornos');
  const grupos = agruparRetornos(retornos.dados?.itens ?? []);
  const [aExecutar, setAExecutar] = useState<string | null>(null);
  const [aberta, setAberta] = useState<{ id: string; acao: AcaoRetorno } | null>(null);
  const [quantidade, setQuantidade] = useState('');
  const [condicao, setCondicao] = useState('');

  const abrir = (r: RetornoLinha, acao: AcaoRetorno) => {
    setAberta({ id: r.id, acao });
    setCondicao('');
    setQuantidade(String(acao.chave === 'receber' ? faltaReceber(r) : acao.chave === 'libertar' ? porLibertar(r) : ''));
  };

  const confirmar = async (r: RetornoLinha, acao: AcaoRetorno) => {
    const entrada = entradaAcaoRetorno(r, acao.chave, quantidade, condicao);
    if (!entrada.ok) {
      toast.error(entrada.erro);
      return;
    }
    setAExecutar(r.id);
    try {
      await recursos.atualizar('kubuka_retornos', r.id, entrada.campos);
      await recursos.acao('kubuka_retornos', r.id, acao.chave === 'libertar' ? 'libertar' : acao.chave);
      toast.success('Retorno atualizado.');
      setAberta(null);
      retornos.recarregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar o retorno.');
    } finally {
      setAExecutar(null);
    }
  };

  const opcoes = (acao: AcaoRetorno) => (acao.chave === 'receber' ? CONDICOES_RECECAO : CONDICOES_INSPECAO_ECRA);

  return (
    <div>
      <CabecalhoPagina titulo="Retornos de mercadoria" descricao="Mercadoria recusada que volta ao armazém: receber, inspecionar e libertar." voltarPara={null} acoes={<Link href="/entregas" className="text-sm underline-offset-2 hover:underline">Entregas</Link>}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={retornos.dados?.total} carregados={retornos.dados?.itens?.length} />
      {retornos.erro && <ErroCarga erro={retornos.erro} aoTentar={retornos.recarregar} />}
      {!retornos.dados && !retornos.erro && <Carregando />}
      {retornos.dados && !grupos.length && <EstadoVazio titulo="Sem retornos" texto="Quando uma entrega for recusada e a mercadoria voltar, aparece aqui." acao={null} />}
      {retornos.dados && grupos.length > 0 && (
        <div className="grid max-w-3xl gap-4">
          {grupos.map((g) => (
            <section key={g.chave} className="grid gap-2">
              <h2 className="text-base font-semibold">{g.rotulo}</h2>
              <ul className="grid gap-2">
                {g.retornos.map((r) => {
                  const acoes = podeEditar ? acoesRetorno(r) : [];
                  return (
                    <li key={r.id} className="bg-card grid gap-2 rounded-xl border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <Link href={`/r/kubuka_retornos/${r.id}`} className="block truncate font-medium underline-offset-2 hover:underline">Retorno de {Number(r.quantidade ?? 0)} un</Link>
                          <p className="text-muted-foreground truncate text-xs tabular-nums">Recebida {Number(r.quantidade_recebida ?? 0)} · retida {Number(r.quantidade_retida_un ?? 0)} · libertada {Number(r.quantidade_liberada_un ?? 0)}</p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                          <Badge variant="outline" className="">{ROTULO_ESTADO[String(r.status)] ?? r.status}</Badge>
                          {acoes.map((a) => (
                            <Button key={a.chave} size="sm" variant="outline" className="" disabled={aExecutar === r.id} onClick={() => abrir(r, a)}>{a.rotulo}</Button>
                          ))}
                        </div>
                      </div>
                      {aberta?.id === r.id && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input type="text" inputMode="decimal" className="w-28" value={quantidade} aria-label={aberta.acao.chave === 'inspecionar' ? 'Quantidade conforme' : 'Quantidade'} placeholder={aberta.acao.chave === 'inspecionar' ? 'Conforme' : 'Quantidade'} onChange={(ev: { target: { value: string } }) => setQuantidade(ev.target.value)} />
                          {aberta.acao.chave !== 'libertar' && (
                            <select className="border-input bg-background h-9 rounded-md border px-2 text-sm" value={condicao} aria-label="Condição" onChange={(ev) => setCondicao(ev.target.value)}>
                              <option value="">Escolha a condição</option>
                              {opcoes(aberta.acao).map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                          )}
                          <Button size="sm" variant="default" className="" disabled={aExecutar === r.id} onClick={() => confirmar(r, aberta.acao)}>Confirmar {aberta.acao.rotulo.toLowerCase()}</Button>
                          <Button size="sm" variant="ghost" className="" onClick={() => setAberta(null)}>Voltar</Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
