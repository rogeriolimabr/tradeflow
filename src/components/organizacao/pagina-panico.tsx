'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { ControloImagem } from '@/components/recurso/controlo-imagem';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { obterPosicao } from '@/lib/dispositivo';
import { formatarKz } from '@/nucleo/texto';
import { corpoPedidoPanico, errosPanico, estadoPanico, FORM_PANICO_VAZIO, ligacaoWhatsApp, textoPartilhaPanico, type FormPanico, type Gps } from '@/modulos/organizacao/panico-ecra';

type Pedido = { id: string; loja_nome: string; produto: string; estado: string; preco_kz: number; gps_lat?: number | null; gps_lng?: number | null };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type ErroDeApi = Error & { erros?: Record<string, string> };

/**
 * Botão do Pânico (réplica de BotaoPanico.jsx): gôndola vazia → loja, produto e foto, GPS opcional, e partilha no WhatsApp.
 * Preço, estado e bónus são do servidor; carteira bloqueada ou erro do servidor aparecem como mensagem.
 */
export function PaginaPanico() {
  const lista = useCarregar(() => recursos.listar('pedidos_panico', { por_pagina: 20 }), []) as Carga<{ itens: Pedido[]; total?: number }>;
  const [f, setF] = useState<FormPanico>(FORM_PANICO_VAZIO);
  const [gps, setGps] = useState<Gps>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aEnviar, setAEnviar] = useState(false);
  const mudar = (k: keyof FormPanico) => (ev: { target: { value: string } }) => setF((x) => ({ ...x, [k]: ev.target.value }));

  async function localizar() {
    try { const p = await obterPosicao({}); setGps({ latitude: p.latitude, longitude: p.longitude }); toast.success('Localização registada.'); }
    catch (e) { toast.error((e as Error).message); }
  }

  async function enviar() {
    const e = errosPanico(f);
    setErros(e);
    if (Object.keys(e).length) return;
    setAEnviar(true);
    try {
      await recursos.criar('pedidos_panico', corpoPedidoPanico(f, gps));
      toast.success('Pedido enviado. Um promotor é atribuído pela gestão.');
      setF(FORM_PANICO_VAZIO); setGps(null);
      lista.recarregar();
    } catch (x) {
      const err = x as ErroDeApi;
      if (err.erros) setErros(err.erros);
      toast.error(err.message || 'Não foi possível enviar o pedido.');
    } finally { setAEnviar(false); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="Botão do Pânico" descricao="Gôndola vazia: peça um promotor para a loja." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      <section className="bg-card mb-4 grid gap-3 rounded-xl border p-4">
        <div className="grid gap-1.5">
          <Label className="" htmlFor="panico-loja">Loja</Label>
          <Input className="" type="text" id="panico-loja" maxLength={160} value={f.loja_nome} onChange={mudar('loja_nome')} aria-invalid={erros.loja_nome ? true : undefined} />
          {erros.loja_nome && <p role="alert" className="text-destructive text-xs">{erros.loja_nome}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label className="" htmlFor="panico-produto">Produto em ruptura</Label>
          <Input className="" type="text" id="panico-produto" maxLength={160} value={f.produto} onChange={mudar('produto')} aria-invalid={erros.produto ? true : undefined} />
          {erros.produto && <p role="alert" className="text-destructive text-xs">{erros.produto}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label className="" htmlFor="panico-foto">Foto da gôndola vazia</Label>
          <ControloImagem id="panico-foto" valor={f.foto_url} aoMudar={(v: string) => setF((x) => ({ ...x, foto_url: v }))} empresaId={undefined} invalido={Boolean(erros.foto_url)} />
          {erros.foto_url && <p role="alert" className="text-destructive text-xs">{erros.foto_url}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label className="" htmlFor="panico-desc">Descrição (opcional)</Label>
          <Input className="" type="text" id="panico-desc" maxLength={1000} value={f.descricao} onChange={mudar('descricao')} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button className="" variant="outline" size="sm" onClick={localizar}>{gps ? 'Atualizar localização' : 'Registar localização (GPS)'}</Button>
          {gps && <span className="text-muted-foreground text-xs tabular-nums">{gps.latitude.toFixed(5)}, {gps.longitude.toFixed(5)}</span>}
        </div>
        <Button className="h-16 w-full bg-red-600 text-lg font-semibold text-white hover:bg-red-700" variant="default" size="lg" disabled={aEnviar} onClick={enviar}>
          {aEnviar ? 'A enviar…' : 'PEDIR PROMOTOR AGORA'}
        </Button>
      </section>
      <h2 className="mb-2 text-sm font-medium">Pedidos recentes</h2>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && !lista.dados.itens.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos de pânico aparecem aqui." acao={null} />}
      <ul className="grid gap-2">
        {(lista.dados?.itens ?? []).map((p) => {
          const e = estadoPanico(p.estado);
          return (
            <li key={p.id} className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
              <div>
                <p className="text-sm font-medium">{p.produto} · {p.loja_nome}</p>
                <p className="text-muted-foreground text-xs tabular-nums">{formatarKz(p.preco_kz)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={e.cor} className="">{e.rotulo}</Badge>
                <a className="text-xs underline" href={ligacaoWhatsApp(textoPartilhaPanico(p))} target="_blank" rel="noreferrer">Partilhar no WhatsApp</a>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
