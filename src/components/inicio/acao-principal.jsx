import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONS = {
  acao: { Icone: ShieldCheck, barra: 'bg-primary', icone: 'text-destaque-texto' },
  perigo: { Icone: AlertTriangle, barra: 'bg-perigo', icone: 'text-perigo' },
  alerta: { Icone: Clock, barra: 'bg-alerta', icone: 'text-alerta' },
  ok: { Icone: CheckCircle2, barra: 'bg-ok', icone: 'text-ok' },
};

/** O que fazer agora: uma só ação em destaque por ecrã. `href` começado por # salta para uma secção da página. */
export function AcaoPrincipal({ tom = 'acao', titulo, texto, href, rotulo, rotuloSecao = 'Agora' }) {
  const t = TONS[tom] ?? TONS.acao;
  const botao = cn('bg-primary text-primary-foreground inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold sm:w-auto',
    'focus-visible:ring-ring focus-visible:ring-offset-background transition-transform focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.99]');
  return (
    <section aria-labelledby="acao-principal" className="bg-card relative overflow-hidden rounded-xl border">
      <span className={cn('absolute inset-y-0 left-0 w-1.5', t.barra)} aria-hidden="true" />
      <div className="flex flex-col gap-4 p-5 pl-6 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <t.Icone className={cn('mt-0.5 size-6 shrink-0', t.icone)} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{rotuloSecao}</p>
            <h2 id="acao-principal" className="text-lg leading-snug font-semibold">{titulo}</h2>
            {texto && <p className="text-muted-foreground mt-1 text-sm">{texto}</p>}
          </div>
        </div>
        {href && (href.startsWith('#')
          ? <a href={href} className={botao}>{rotulo}<ArrowRight className="size-4" aria-hidden="true" /></a>
          : <Link href={href} className={botao}>{rotulo}<ArrowRight className="size-4" aria-hidden="true" /></Link>)}
      </div>
    </section>
  );
}
