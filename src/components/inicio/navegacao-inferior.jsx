'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { icone } from '@/components/recurso/icones';
import { cn } from '@/lib/utils';

const ativoEm = (caminho, href) => (href === '/' ? caminho === '/' : caminho === href || caminho.startsWith(`${href}/`));
const classe = (ativo) => cn('focus-visible:bg-accent relative flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium focus-visible:outline-none',
  ativo ? 'text-foreground' : 'text-muted-foreground');

/**
 * Barra no fundo do ecrã (só telemóvel), ao alcance do polegar: até 4 destinos do perfil + "Menu".
 * itens: [{ href, rotulo, icone (nome), total? }]
 */
export function NavegacaoInferior({ itens, aoAbrirMenu }) {
  const caminho = usePathname();
  const colunas = itens.length + (aoAbrirMenu ? 1 : 0);
  return (
    <nav aria-label="Atalhos" className="bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t border-dashed pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-xl" style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}>
        {itens.map(({ href, rotulo, icone: nome, total }) => {
          const Icone = icone(nome);
          const ativo = ativoEm(caminho, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={ativo ? 'page' : undefined} className={classe(ativo)}>
                {ativo && <span className="bg-primary absolute top-0 h-0.5 w-8 rounded-full" aria-hidden="true" />}
                <span className="relative">
                  <Icone className="size-5" aria-hidden="true" />
                  {total > 0 && <span className="bg-primary text-primary-foreground numero absolute -top-1.5 -right-2.5 min-w-4 rounded-full px-1 text-[10px] leading-4">{total > 99 ? '99+' : total}<span className="sr-only"> pendentes</span></span>}
                </span>
                {rotulo}
              </Link>
            </li>
          );
        })}
        {aoAbrirMenu && (
          <li>
            <button type="button" onClick={aoAbrirMenu} className={classe(false)} aria-haspopup="dialog">
              <Menu className="size-5" aria-hidden="true" />Menu
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
