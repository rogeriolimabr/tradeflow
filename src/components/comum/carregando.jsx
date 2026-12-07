import { Skeleton } from '@/components/ui/skeleton';

/** Esqueleto de carregamento com N linhas. */
export function Carregando({ linhas = 5, className = '' }) {
  return (
    <div className={`flex flex-col gap-3 ${className}`} role="status" aria-label="A carregar">
      {Array.from({ length: linhas }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
    </div>
  );
}
