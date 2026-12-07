'use client';

import { MapPin, CheckCircle2, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EstadoVazio } from '@/components/comum/estado-vazio';

/** Lojas do dia (roteiro primeiro, depois as restantes) com o estado de cada visita. */
export function ListaLojasDia({ lojas, planeadas = [], concluidas = [], desativado = false, aoEscolher, textoVazio }) {
  const plano = new Set(planeadas);
  const feitas = new Set(concluidas);
  const ordem = [...lojas].sort((a, b) => Number(plano.has(b.id)) - Number(plano.has(a.id)) || a.nome.localeCompare(b.nome));
  if (!ordem.length) return <EstadoVazio icone={MapPin} titulo="Sem lojas" texto={textoVazio} />;
  return (
    <ul className="flex flex-col gap-2">
      {ordem.map((l) => (
        <li key={l.id} className={`flex items-center gap-3 rounded-xl border p-3 ${plano.has(l.id) ? 'border-primary' : ''}`}>
          {feitas.has(l.id) ? <CheckCircle2 className="size-5 shrink-0 text-green-600" aria-label="Visitada" /> : <MapPin className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{l.nome}</p>
            <p className="text-muted-foreground truncate text-xs">{[plano.has(l.id) && 'No roteiro de hoje', l.rede].filter(Boolean).join(' · ')}</p>
          </div>
          <Button size="sm" disabled={desativado} onClick={() => aoEscolher(l)}><Navigation /> Check-in</Button>
        </li>
      ))}
    </ul>
  );
}
