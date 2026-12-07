import Link from 'next/link';
import { cn } from '@/lib/utils';

const TONS = { ok: 'text-ok', alerta: 'text-alerta', perigo: 'text-perigo', neutro: '' };

/**
 * Números do momento, em mosaico (2 colunas no telemóvel, 4 no computador).
 * itens: [{ chave, rotulo, valor, detalhe?, tom?, href? }] — valor null mostra "—" (nunca 0 inventado).
 */
export function Pulso({ titulo = 'Pulso do dia', itens }) {
  return (
    <section aria-labelledby="pulso">
      <h2 id="pulso" className="sr-only">{titulo}</h2>
      <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {itens.map((i) => {
          const corpo = (
            <>
              <span className="text-muted-foreground text-xs font-medium">{i.rotulo}</span>
              <span className={cn('numero mt-1 text-3xl leading-none font-semibold', TONS[i.tom] ?? '')}>{i.valor ?? '—'}</span>
              {i.detalhe && <span className="text-muted-foreground mt-1.5 text-xs">{i.detalhe}</span>}
            </>
          );
          const caixa = 'bg-card flex h-full min-h-24 flex-col rounded-xl border p-3.5';
          return (
            <li key={i.chave}>
              {i.href
                ? <Link href={i.href} className={cn(caixa, 'hover:border-primary/70 focus-visible:ring-ring transition-colors focus-visible:ring-2 focus-visible:outline-none')}>{corpo}</Link>
                : <div className={caixa}>{corpo}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
