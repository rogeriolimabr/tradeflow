'use client';

import { CloudOff, RefreshCw, CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Mostra se há rede, quantas operações esperam envio e as que o servidor recusou. */
export function EstadoSincronizacao({ online, enviando, pendentes, falhas = [], rotuloRecurso = (r) => r, aoEnviar, aoDescartar }) {
  const Icone = !online ? CloudOff : pendentes ? RefreshCw : CheckCircle2;
  const texto = !online
    ? `Sem internet — ${pendentes} por enviar (fica guardado no telemóvel)`
    : pendentes ? `${pendentes} por enviar` : 'Tudo enviado';
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-3" role="status" aria-live="polite">
      <div className="flex items-center gap-2">
        <Icone className={`size-4 shrink-0 ${!online ? 'text-yellow-500' : pendentes ? 'text-blue-500' : 'text-green-600'} ${enviando ? 'animate-spin' : ''}`} aria-hidden="true" />
        <p className="flex-1 text-sm">{texto}</p>
        {pendentes > 0 && <Button size="sm" variant="outline" disabled={enviando} onClick={aoEnviar}>Enviar agora</Button>}
      </div>
      {falhas.map((f) => (
        <div key={f.seq} className="flex items-start gap-2 rounded-md bg-red-500/10 p-2 text-xs">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-red-500" aria-hidden="true" />
          <p className="flex-1"><strong>{rotuloRecurso(f.recurso)}:</strong> {f.erro}</p>
          {aoDescartar && <Button size="icon" variant="ghost" className="size-6" aria-label="Descartar" onClick={() => aoDescartar(f.seq)}><Trash2 className="size-3.5" /></Button>}
        </div>
      ))}
    </div>
  );
}
