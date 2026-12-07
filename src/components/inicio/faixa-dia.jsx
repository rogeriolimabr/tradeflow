'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

const DIAS = { SEG: 'Segunda-feira', TER: 'Terça-feira', QUA: 'Quarta-feira', QUI: 'Quinta-feira', SEX: 'Sexta-feira', SAB: 'Sábado', DOM: 'Domingo' };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const somarDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const diaPorExtenso = (dia, codigo) => `${DIAS[codigo] ?? ''}, ${Number(dia.slice(8, 10))} de ${MESES[Number(dia.slice(5, 7)) - 1]}`;
const CURTOS = { SEG: 'Seg', TER: 'Ter', QUA: 'Qua', QUI: 'Qui', SEX: 'Sex', SAB: 'Sáb', DOM: 'Dom' };
const diaCurto = (dia, codigo) => `${CURTOS[codigo] ?? ''}, ${Number(dia.slice(8, 10))} ${MESES[Number(dia.slice(5, 7)) - 1].slice(0, 3)}`;
const saudacao = (hora) => (!hora ? 'Olá' : hora < '12:00' ? 'Bom dia' : hora < '18:00' ? 'Boa tarde' : 'Boa noite');

/**
 * Faixa de topo de um ecrã "do dia": saudação na hora da operação, título, contexto e troca de dia.
 * A linha tracejada é o traço de rota da identidade TradeFlow.
 */
export function FaixaDia({ titulo, contexto, dia, codigoDia, hoje, hora, fuso = 'Luanda', aoMudarDia }) {
  const ehHoje = dia === hoje;
  return (
    <header className="grade-pontos -mx-4 -mt-4 border-b border-dashed px-4 pt-5 pb-4 sm:mx-0 sm:mt-0 sm:rounded-xl sm:border sm:p-6">
      <p className="text-muted-foreground text-sm">
        {ehHoje ? `${saudacao(hora)} · ${hora} em ${fuso}` : `A rever um dia anterior · horas de ${fuso}`}
      </p>
      <h1 className="mt-1 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">{titulo}</h1>
      {contexto && <p className="text-muted-foreground mt-0.5 truncate text-sm">{contexto}</p>}
      <nav aria-label="Escolher dia" className="mt-4 flex items-center gap-2">
        <Button variant="outline" size="icon" className="size-11" onClick={() => aoMudarDia(somarDias(dia, -1))} aria-label="Dia anterior"><ChevronLeft /></Button>
        <div className="bg-card flex h-11 min-w-0 flex-1 items-center justify-center rounded-md border px-3 text-sm font-medium" aria-live="polite">
          <span className="truncate">{ehHoje ? 'Hoje · ' : ''}<span className="sm:hidden">{diaCurto(dia, codigoDia)}</span><span className="hidden sm:inline">{diaPorExtenso(dia, codigoDia)}</span></span>
        </div>
        <Button variant="outline" size="icon" className="size-11" disabled={ehHoje} onClick={() => aoMudarDia(somarDias(dia, 1) > hoje ? hoje : somarDias(dia, 1))} aria-label="Dia seguinte"><ChevronRight /></Button>
      </nav>
    </header>
  );
}
