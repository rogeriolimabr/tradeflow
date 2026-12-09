'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { icone } from '@/components/recurso/icones';
import { useSessao } from '@/components/app/sessao';
import { useNavegacao } from '@/components/app/use-navegacao';
import { BotaoVerComo } from '@/components/app/ver-como';
import { useModulos } from '@/components/app/use-modulos';
import { rotuloPapel } from '@/nucleo/registro';
import { cn } from '@/lib/utils';

const SUBTITULO = { campo: 'Trabalho de campo', equipa: 'Acompanhamento da equipa', consulta: 'Cadastros e administração' };

/** Menu lateral: grupos decididos pelo perfil e pelas permissões (ver modulos/acesso/navegacao.ts). */
export function MenuLateral({ aoNavegar }) {
  const caminho = usePathname();
  const { usuario, sair } = useSessao();
  const { perfil, grupos: todos } = useNavegacao();
  const { visiveis, ativo: moduloDe, menuAtivo } = useModulos();
  const grupos = menuAtivo ?? todos;
  const ativo = (href) => (href === '/' ? caminho === '/' : caminho === href || caminho.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-dashed px-5 py-5">
        {/* Provisório: o TradeFlow ainda não tem logótipo oficial no projeto — mantém-se o "TF". */}
        <span className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-lg text-sm font-bold" aria-hidden="true">TF</span>
        <div className="min-w-0 leading-tight">
          <p className="font-semibold">TradeFlow</p>
          <p className="text-muted-foreground truncate text-xs">{moduloDe ? moduloDe.rotulo : SUBTITULO[perfil]}</p>
        </div>
      </div>
      {visiveis.length > 1 && (
        <div className="border-b border-dashed p-3">
          <Link href="/" onClick={aoNavegar} className="hover:bg-accent focus-visible:ring-ring flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none">
            <LayoutGrid className="text-muted-foreground size-4" aria-hidden="true" />Módulos
          </Link>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto p-3" aria-label="Navegação principal">
        {grupos.map((g) => (
          <div key={g.rotulo ?? 'inicio'} className="mb-4">
            {g.rotulo && <p className="text-muted-foreground px-3 pb-1 text-[11px] font-medium tracking-wide uppercase">{g.rotulo}</p>}
            <ul className="flex flex-col gap-0.5">
              {g.itens.map(({ href, rotulo, icone: nome }) => {
                const Icone = icone(nome);
                return (
                  <li key={href}>
                    <Link href={href} onClick={aoNavegar} aria-current={ativo(href) ? 'page' : undefined}
                      className={cn('hover:bg-accent focus-visible:ring-ring relative flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none',
                        ativo(href) && 'bg-accent font-medium')}>
                      {ativo(href) && <span className="bg-primary absolute inset-y-1.5 left-0 w-1 rounded-full" aria-hidden="true" />}
                      <Icone className={cn('size-4', ativo(href) ? 'text-destaque-texto' : 'text-muted-foreground')} aria-hidden="true" />{rotulo}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-dashed p-4">
        <p className="truncate text-sm font-medium">{usuario.nome}</p>
        <p className="text-muted-foreground mb-3 truncate text-xs">{rotuloPapel(usuario.papel)}{usuario.empresa ? ` · ${usuario.empresa.nome_curto ?? usuario.empresa.nome}` : ''}</p>
        <div className="mb-2"><BotaoVerComo /></div>
        <Button variant="outline" size="sm" className="min-h-10 w-full" onClick={sair}><LogOut /> Sair</Button>
      </div>
    </div>
  );
}
