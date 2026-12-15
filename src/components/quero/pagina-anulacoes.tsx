'use client';

import { useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { quero } from '@/lib/api';
import { corpoPrever, montarCancelamentoLote, montarReconciliacao, resumoLote } from '@/modulos/quero/anulacoes-ecra';

type Candidato = { venda_numero?: string; pedido_numero?: string; valor?: number; bloqueio?: string };
type PrevisaoLote = { total: number; alvos: number; elegiveis: Candidato[]; bloqueados: Candidato[] };
type PrevisaoRecon = { total_anuladas: number; a_reclassificar: number; ja_anuladas: number; anuladas: { numero?: string; valor_cancelado?: number }[]; ignoradas: { numero?: string; motivo: string }[] };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

const novoId = (p: string) => `${p}:${crypto.randomUUID()}`;
const kz = (v?: number) => `${Math.round(v ?? 0).toLocaleString('pt-PT')} Kz`;

/**
 * Cancelamento em lote e reconciliação de anulações (réplicas de CancelamentoLote.jsx e ReconciliarAnulacoes.jsx); só admin/gestor.
 * A previsão não muda nada; executar exige motivo, e o request_id fica o mesmo enquanto o lote não terminar, para repetir sem duplicar.
 */
export function PaginaAnulacoes() {
  const [teste, setTeste] = useState(false);
  const lote = useCarregar(() => quero.cancelarLote(corpoPrever(teste)), [teste]) as Carga<PrevisaoLote>;
  const recon = useCarregar(() => quero.reconciliarAnulacoes(corpoPrever(teste)), [teste]) as Carga<PrevisaoRecon>;
  const [motivoLote, setMotivoLote] = useState('');
  const [limite, setLimite] = useState('');
  const [idLote, setIdLote] = useState(() => novoId('LOTE'));
  const [motivoRecon, setMotivoRecon] = useState('');
  const [idRecon, setIdRecon] = useState(() => novoId('RECON'));
  const [aEnviar, setAEnviar] = useState('');
  const [erro, setErro] = useState('');

  async function cancelarLote() {
    const r = montarCancelamentoLote({ ambiente_teste: teste, motivo: motivoLote, limite, request_id: idLote });
    if (!r.ok) { setErro(r.erro); return; }
    setErro(''); setAEnviar('lote');
    try {
      const res = await quero.cancelarLote(r.corpo);
      toast.success(resumoLote(res));
      if (!(res.restantes > 0)) { setIdLote(novoId('LOTE')); setMotivoLote(''); }
      lote.recarregar(); recon.recarregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível cancelar o lote.');
    } finally { setAEnviar(''); }
  }

  async function reconciliar() {
    const r = montarReconciliacao({ ambiente_teste: teste, motivo: motivoRecon, request_id: idRecon });
    if (!r.ok) { setErro(r.erro); return; }
    setErro(''); setAEnviar('recon');
    try {
      const res = await quero.reconciliarAnulacoes(r.corpo);
      toast.success(`${res.recuperadas ?? 0} venda(s) reclassificada(s) como anulada(s).`);
      setIdRecon(novoId('RECON')); setMotivoRecon('');
      recon.recarregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível reconciliar.');
    } finally { setAEnviar(''); }
  }

  const l = lote.dados;
  const rc = recon.dados;
  return (
    <div>
      <CabecalhoPagina titulo="Anulações em lote" descricao="Cancelar vendas confirmadas de pedidos já entregues e reclassificar anulações já registadas no livro. Só a gestão; o stock não é reposto." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={teste} onChange={(e: ChangeEvent<HTMLInputElement>) => setTeste(e.target.checked)} /> Ambiente de teste
      </label>
      {erro && <p role="alert" className="text-destructive mb-3 text-sm">{erro}</p>}
      <div className="grid max-w-3xl gap-6">
        <section className="bg-card grid gap-3 rounded-xl border p-4">
          <h2 className="text-base font-semibold">Cancelamento em lote</h2>
          {lote.erro && <ErroCarga erro={lote.erro} aoTentar={lote.recarregar} />}
          {lote.carregando && !l && <p className="text-muted-foreground text-sm">A carregar…</p>}
          {l && (
            <>
              <p className="text-sm">{l.alvos} elegível(is) de {l.total} candidata(s).</p>
              {l.elegiveis.slice(0, 20).map((c, i) => <p key={`e${i}`} className="text-sm">Venda {c.venda_numero} · pedido {c.pedido_numero} · {kz(c.valor)}</p>)}
              {l.bloqueados.length > 0 && <p className="text-muted-foreground text-sm">Bloqueadas: {l.bloqueados.map((c) => `${c.pedido_numero} (${c.bloqueio})`).join('; ')}</p>}
            </>
          )}
          <div className="grid gap-1.5">
            <Label className="" htmlFor="al-motivo">Motivo (mínimo 5 letras)</Label>
            <Input className="" type="text" id="al-motivo" value={motivoLote} maxLength={300} onChange={(e: ChangeEvent<HTMLInputElement>) => setMotivoLote(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="" htmlFor="al-limite">Máximo por chamada (1 a 20; vazio = 6)</Label>
            <Input className="" type="text" inputMode="numeric" id="al-limite" value={limite} onChange={(e: ChangeEvent<HTMLInputElement>) => setLimite(e.target.value)} />
          </div>
          <div><Button className="" size="default" variant="destructive" disabled={aEnviar !== '' || !l || l.alvos === 0} onClick={cancelarLote}>{aEnviar === 'lote' ? 'A cancelar…' : 'Cancelar vendas elegíveis'}</Button></div>
        </section>
        <section className="bg-card grid gap-3 rounded-xl border p-4">
          <h2 className="text-base font-semibold">Reconciliar anulações</h2>
          {recon.erro && <ErroCarga erro={recon.erro} aoTentar={recon.recarregar} />}
          {recon.carregando && !rc && <p className="text-muted-foreground text-sm">A carregar…</p>}
          {rc && (
            <>
              <p className="text-sm">{rc.a_reclassificar} a reclassificar (CANCELADA → ANULADA); {rc.ja_anuladas} já anulada(s).</p>
              {rc.anuladas.slice(0, 20).map((a, i) => <p key={`a${i}`} className="text-sm">Venda {a.numero} · {kz(a.valor_cancelado)}</p>)}
              {rc.ignoradas.length > 0 && <p className="text-muted-foreground text-sm">Ignoradas: {rc.ignoradas.map((x) => `${x.numero} (${x.motivo})`).join('; ')}</p>}
            </>
          )}
          <div className="grid gap-1.5">
            <Label className="" htmlFor="rc-motivo">Motivo (mínimo 5 letras)</Label>
            <Input className="" type="text" id="rc-motivo" value={motivoRecon} maxLength={300} onChange={(e: ChangeEvent<HTMLInputElement>) => setMotivoRecon(e.target.value)} />
          </div>
          <div><Button className="" size="default" variant="default" disabled={aEnviar !== '' || !rc || rc.a_reclassificar === 0} onClick={reconciliar}>{aEnviar === 'recon' ? 'A reconciliar…' : 'Reclassificar'}</Button></div>
        </section>
      </div>
    </div>
  );
}
