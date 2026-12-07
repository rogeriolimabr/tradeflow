import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Mostra um erro de carregamento com botão para tentar de novo. */
export function ErroCarga({ erro, aoTentar }) {
  return (
    <div role="alert" className="border-destructive/40 bg-destructive/5 flex flex-col items-start gap-3 rounded-xl border p-5 sm:flex-row sm:items-center">
      <AlertTriangle className="text-destructive size-5 shrink-0" />
      <p className="flex-1 text-sm">{erro?.message ?? 'Não foi possível carregar.'}</p>
      {aoTentar && <Button variant="outline" size="sm" onClick={aoTentar}>Tentar de novo</Button>}
    </div>
  );
}
