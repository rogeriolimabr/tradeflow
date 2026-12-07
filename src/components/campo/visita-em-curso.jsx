'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { formatarDataHora } from '@/nucleo/texto';

/** Cabeçalho da visita aberta, separadores de trabalho (children por separador) e check-out. */
export function VisitaEmCurso({ titulo, inicio, separadores, aoCheckout, obterPosicao }) {
  const [ativo, setAtivo] = useState(separadores[0]?.chave);
  const [fechar, setFechar] = useState(false);
  const [obs, setObs] = useState('');
  const [fechada, setFechada] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const atual = separadores.find((s) => s.chave === ativo) ?? separadores[0];

  async function confirmar() {
    setOcupado(true);
    let posicao = null;
    try { posicao = await obterPosicao(); } catch { /* o check-out regista-se mesmo sem GPS */ }
    try { await aoCheckout({ posicao, observacoes: obs.trim(), lojaFechada: fechada, motivoLojaFechada: motivo.trim() }); } finally { setOcupado(false); }
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4" aria-label="Visita em curso">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{titulo}</p>
          <p className="text-muted-foreground text-xs">Check-in {formatarDataHora(inicio)}</p>
        </div>
        <Button size="sm" variant={fechar ? 'secondary' : 'default'} onClick={() => setFechar(!fechar)}><LogOut /> Check-out</Button>
      </div>
      {fechar && (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed p-3">
          <Label htmlFor="obs-visita">Dificuldades / observações</Label>
          <Textarea id="obs-visita" rows={2} maxLength={2000} value={obs} onChange={(e) => setObs(e.target.value)} />
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={fechada} onCheckedChange={(v) => setFechada(!!v)} /> A loja estava fechada</label>
          {fechada && <Textarea aria-label="Motivo da loja fechada" placeholder="Porque estava fechada?" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />}
          <Button disabled={ocupado || (fechada && motivo.trim().length < 3)} onClick={confirmar}>Confirmar check-out</Button>
        </div>
      )}
      <div className="flex gap-1 rounded-lg bg-muted p-1" role="tablist">
        {separadores.map((s) => (
          <button key={s.chave} type="button" role="tab" aria-selected={s.chave === atual?.chave}
            className={`flex-1 rounded-md px-2 py-1.5 text-sm ${s.chave === atual?.chave ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}
            onClick={() => setAtivo(s.chave)}>{s.rotulo}</button>
        ))}
      </div>
      <div role="tabpanel">{atual?.conteudo}</div>
    </section>
  );
}
