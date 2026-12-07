import Link from 'next/link';
import { ChevronRight, CircleCheck } from 'lucide-react';
import { formatarNumero } from '@/nucleo/texto';
import { cn } from '@/lib/utils';

const NIVEL = {
  acao: { cor: 'bg-primary', rotulo: 'Para fazer' },
  perigo: { cor: 'bg-perigo', rotulo: 'Urgente' },
  alerta: { cor: 'bg-alerta', rotulo: 'Atenção' },
  info: { cor: 'bg-apoio', rotulo: 'Informação' },
};

/**
 * Pendências como linhas grandes de toque: cada linha leva à lista já filtrada com o mesmo número.
 * itens: [{ chave, rotulo, detalhe, total, href, nivel }]
 */
export function ListaPendencias({ titulo = 'Pendências', itens, textoVazio = 'Nada pendente. Bom trabalho.' }) {
  return (
    <section aria-labelledby="pendencias" className="flex flex-col gap-2">
      <h2 id="pendencias" className="text-base font-semibold">{titulo}{itens.length > 0 && <span className="text-muted-foreground font-normal"> · {itens.length}</span>}</h2>
      {itens.length === 0 ? (
        <p className="text-muted-foreground flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm"><CircleCheck className="text-ok size-5" aria-hidden="true" />{textoVazio}</p>
      ) : (
        <ul className="bg-card divide-y overflow-hidden rounded-xl border">
          {itens.map((p) => {
            const n = NIVEL[p.nivel] ?? NIVEL.info;
            return (
              <li key={p.chave}>
                <Link href={p.href} className="hover:bg-accent focus-visible:bg-accent flex min-h-16 items-center gap-3 px-4 py-3 transition-colors focus-visible:outline-none">
                  <span className={cn('h-9 w-1 shrink-0 rounded-full', n.cor)} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug">{p.rotulo}</span>
                    <span className="text-muted-foreground block text-xs"><span className="sr-only">{n.rotulo}: </span>{p.detalhe}</span>
                  </span>
                  <span className="numero text-xl font-semibold">{formatarNumero(p.total)}</span>
                  <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
