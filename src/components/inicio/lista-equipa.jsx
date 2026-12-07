'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarOff, CheckCircle2, CircleDashed, MapPin, MapPinOff, Users } from 'lucide-react';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { cn } from '@/lib/utils';

/** Como mostrar cada estado: sempre ícone + texto (nunca só cor). */
export const ESTADOS_EQUIPA = {
  SEM_INICIO: { rotulo: 'Sem check-in', rotuloPassado: 'Sem visitas', Icone: CircleDashed, cor: 'text-alerta', ponto: 'bg-alerta', atencao: true },
  FORA_RAIO: { rotulo: 'Fora do raio', Icone: MapPinOff, cor: 'text-perigo', ponto: 'bg-perigo', atencao: true },
  EM_LOJA: { rotulo: 'Em loja', Icone: MapPin, cor: 'text-destaque-texto', ponto: 'bg-primary' },
  AUSENTE: { rotulo: 'Ausência registada', Icone: CalendarOff, cor: 'text-muted-foreground', ponto: 'bg-muted-foreground/50' },
  TERMINOU: { rotulo: 'Terminou', Icone: CheckCircle2, cor: 'text-ok', ponto: 'bg-ok' },
};
const FILTROS = [
  { chave: 'todos', rotulo: 'Todos', teste: () => true },
  { chave: 'atencao', rotulo: 'Precisam de atenção', teste: (p) => ESTADOS_EQUIPA[p.estado]?.atencao },
  { chave: 'loja', rotulo: 'Em loja', teste: (p) => p.estado === 'EM_LOJA' },
  { chave: 'fim', rotulo: 'Terminaram', teste: (p) => p.estado === 'TERMINOU' },
];
const iniciais = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/**
 * Equipa do dia como uma rota: uma linha tracejada liga as pessoas, cada ponto com a cor do estado.
 * pessoas: [{ id, nome, funcao, estado, loja_atual, desde, visitas, concluidas, previstas, primeira, ausencia }]
 */
export function ListaEquipa({ pessoas, ehHoje = true, rotuloAusencia = (v) => v, rotuloFuncao = (v) => v, hrefPessoa, id = 'equipa' }) {
  const [filtro, setFiltro] = useState('todos');
  const f = FILTROS.find((x) => x.chave === filtro);
  const visiveis = pessoas.filter(f.teste);
  const contar = (x) => pessoas.filter(x.teste).length;

  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="flex scroll-mt-20 flex-col gap-3">
      <h2 id={`${id}-titulo`} className="text-base font-semibold">Equipa {ehHoje ? 'hoje' : 'no dia'}<span className="text-muted-foreground font-normal"> · {pessoas.length}</span></h2>
      {pessoas.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Filtrar equipa">
          {FILTROS.map((x) => (
            <button key={x.chave} type="button" aria-pressed={filtro === x.chave} onClick={() => setFiltro(x.chave)}
              className={cn('focus-visible:ring-ring flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none',
                filtro === x.chave ? 'bg-foreground text-background border-foreground' : 'hover:bg-accent')}>
              {x.rotulo}<span className="numero opacity-70">{contar(x)}</span>
            </button>
          ))}
        </div>
      )}
      {!pessoas.length && <EstadoVazio icone={Users} titulo="Ninguém com roteiro neste dia" texto="Defina roteiros em Campo › Roteiros para a equipa aparecer aqui." />}
      {pessoas.length > 0 && !visiveis.length && <p className="text-muted-foreground rounded-xl border border-dashed p-4 text-sm">Ninguém neste filtro.</p>}
      {visiveis.length > 0 && (
        <ol className="relative flex flex-col gap-2 before:absolute before:top-4 before:bottom-4 before:left-[1.375rem] before:border-l-2 before:border-dashed before:content-['']">
          {visiveis.map((p) => {
            const e = ESTADOS_EQUIPA[p.estado];
            const rotulo = !ehHoje && p.estado === 'SEM_INICIO' ? e.rotuloPassado : p.ausencia ? rotuloAusencia(p.ausencia) : e.rotulo;
            const linha2 = p.estado === 'EM_LOJA' || (p.estado === 'FORA_RAIO' && p.loja_atual)
              ? `${p.loja_atual ?? 'Loja'}${p.desde ? ` · desde ${p.desde}` : ''}`
              : !p.previstas && !p.visitas ? 'Sem roteiro neste dia'
                : `${p.concluidas}/${p.previstas || p.visitas} ${p.previstas ? 'lojas do roteiro' : 'visitas concluídas'}${p.primeira ? ` · entrou ${p.primeira}` : ''}`;
            return (
              <li key={p.id} className="relative">
                <Link href={hrefPessoa(p)} className="bg-card hover:border-primary/60 focus-visible:ring-ring flex min-h-16 items-center gap-3 rounded-xl border p-2.5 pr-3 transition-colors focus-visible:ring-2 focus-visible:outline-none">
                  <span className="bg-muted relative grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold" aria-hidden="true">
                    {iniciais(p.nome)}
                    <span className={cn('ring-card absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2', e.ponto)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.nome}</span>
                    <span className="text-muted-foreground block truncate text-xs">{linha2}</span>
                  </span>
                  <span className={cn('flex shrink-0 items-center gap-1 text-xs font-medium', e.cor)}>
                    <e.Icone className="size-4" aria-hidden="true" /><span className="hidden min-[380px]:inline">{rotulo}</span><span className="sr-only min-[380px]:hidden">{rotulo}</span>
                  </span>
                  {p.funcao && <span className="sr-only">, {rotuloFuncao(p.funcao)}</span>}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
