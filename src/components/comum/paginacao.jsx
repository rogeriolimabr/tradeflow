import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatarNumero } from '@/nucleo/texto';

/** Paginação simples: anterior / próxima com resumo. */
export function Paginacao({ pagina, paginas, total, porPagina, aoMudar }) {
  if (!total) return null;
  const de = (pagina - 1) * porPagina + 1;
  const ate = Math.min(total, pagina * porPagina);
  return (
    <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label="Paginação">
      <span className="text-muted-foreground">{formatarNumero(de)}–{formatarNumero(ate)} de {formatarNumero(total)}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={pagina <= 1} onClick={() => aoMudar(pagina - 1)}><ChevronLeft /> Anterior</Button>
        <span className="text-muted-foreground tabular-nums">{pagina}/{paginas}</span>
        <Button variant="outline" size="sm" disabled={pagina >= paginas} onClick={() => aoMudar(pagina + 1)}>Próxima <ChevronRight /></Button>
      </div>
    </nav>
  );
}
