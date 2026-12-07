'use client';

import { useState } from 'react';
import { Clock, LogIn, LogOut, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatarDataHora } from '@/nucleo/texto';

/** Ponto do dia: entrada e saída com GPS (a posição é lida por obterPosicao). */
export function CartaoPonto({ registo, obterPosicao, aoEntrar, aoSair }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);

  async function marcar(fn) {
    setOcupado(true);
    setErro(null);
    let posicao = null;
    try { posicao = await obterPosicao(); } catch (e) { setErro(`${e.message} O ponto fica registado sem GPS.`); }
    try { await fn({ posicao }); } finally { setOcupado(false); }
  }

  const fechado = !!registo?.saida_em;
  return (
    <div className="flex items-center gap-3 rounded-xl border p-3">
      <Clock className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">Ponto de hoje</p>
        <p className="text-muted-foreground text-xs">
          {!registo ? 'Ainda sem entrada.' : `Entrada ${formatarDataHora(registo.entrada_em)}${fechado ? ` · Saída ${formatarDataHora(registo.saida_em)}` : ''}`}
        </p>
        {erro && <p className="text-xs text-yellow-600">{erro}</p>}
      </div>
      {!registo && <Button size="sm" disabled={ocupado} onClick={() => marcar(aoEntrar)}>{ocupado ? <Loader2 className="animate-spin" /> : <LogIn />} Entrada</Button>}
      {registo && !fechado && registo.entrada_em && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => marcar(aoSair)}>{ocupado ? <Loader2 className="animate-spin" /> : <LogOut />} Saída</Button>}
    </div>
  );
}
