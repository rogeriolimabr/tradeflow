import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Título de página com descrição, botão voltar opcional e área de ações. */
export function CabecalhoPagina({ titulo, descricao, voltarPara, acoes, children }) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-dashed pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        {voltarPara && (
          <Button asChild variant="ghost" size="icon" className="mt-0.5 shrink-0" aria-label="Voltar">
            <Link href={voltarPara}><ArrowLeft /></Link>
          </Button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{titulo}</h1>
          {descricao && <p className="text-muted-foreground mt-1 text-sm">{descricao}</p>}
          {children}
        </div>
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}
