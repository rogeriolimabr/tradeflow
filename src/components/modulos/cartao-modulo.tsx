import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { icone } from '@/components/recurso/icones';
import { cn } from '@/lib/utils';
import type { CartaoModulo as DadosCartao } from '@/nucleo/modulos-navegacao';

// Nome de cor declarado no módulo → classes (estáticas, para o Tailwind as encontrar). Cor desconhecida = a principal.
const COR: Readonly<Record<string, string>> = {
  verde: 'bg-ok/15 text-ok',
  azul: 'bg-mod-crm/15 text-mod-crm',
  roxo: 'bg-mod-quero/15 text-mod-quero',
  laranja: 'bg-mod-kubuka/15 text-mod-kubuka',
  amarelo: 'bg-alerta/20 text-destaque-texto',
  vermelho: 'bg-perigo/15 text-perigo',
};
const COR_PADRAO = 'bg-primary/15 text-destaque-texto';

interface Props {
  modulo: DadosCartao;
  href: string;
  aoEscolher?: (nome: string) => void;
}

/** Cartão de um módulo: ícone, nome e descrição vêm da definição do módulo (nunca fixos aqui). */
export function CartaoModulo({ modulo, href, aoEscolher }: Props) {
  const Icone = icone(modulo.icone);
  return (
    <Link href={href} onClick={() => aoEscolher?.(modulo.nome)}
      className="bg-card hover:border-primary focus-visible:ring-ring group flex min-h-32 flex-col gap-3 rounded-xl border p-4 shadow-sm transition-colors focus-visible:ring-2 focus-visible:outline-none sm:p-5">
      <span className={cn('grid size-11 place-items-center rounded-lg', COR[modulo.cor] ?? COR_PADRAO)} aria-hidden="true"><Icone className="size-6" /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-1 font-semibold">{modulo.rotulo}<ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
        {modulo.descricao && <span className="text-muted-foreground text-sm leading-snug">{modulo.descricao}</span>}
      </span>
    </Link>
  );
}
